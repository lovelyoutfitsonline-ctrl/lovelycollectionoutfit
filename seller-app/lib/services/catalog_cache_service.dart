import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../api_config.dart';

class CatalogCacheService {
  static const String _cacheKey = 'lovely_seller_catalog_cache_v1';

  static List<dynamic> products = [];
  static List<dynamic> banners = [];
  static List<Map<String, String>> categoryItems = [
    {'name': 'All', 'image': ''},
  ];
  static bool _diskLoaded = false;
  static Future<bool>? _inFlightRefresh;

  static bool get hasCachedData =>
      products.isNotEmpty || banners.isNotEmpty || categoryItems.length > 1;

  static List<Map<String, String>> _formatCategories(List<dynamic> rawCats) {
    return [
      {'name': 'All', 'image': ''},
      ...rawCats.map((c) {
        if (c is Map) {
          return {
            'name': (c['name'] ?? '').toString(),
            'image': (c['image'] ?? '').toString(),
          };
        }
        return {'name': c.toString(), 'image': ''};
      }).where((c) => c['name']!.isNotEmpty),
    ];
  }

  static Future<void> loadFromDisk() async {
    if (_diskLoaded) return;
    _diskLoaded = true;
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_cacheKey);
      if (raw == null || raw.isEmpty) return;
      final decoded = jsonDecode(raw);
      if (decoded is! Map) return;

      if (decoded['products'] is List) {
        products = List<dynamic>.from(decoded['products'] as List);
      }
      if (decoded['banners'] is List) {
        banners = List<dynamic>.from(decoded['banners'] as List)
            .where((b) => b is Map && b['active'] != false)
            .toList();
      }
      if (decoded['categories'] is List) {
        categoryItems = _formatCategories(decoded['categories'] as List);
      }
    } catch (e) {
      debugPrint('Catalog cache disk load error: $e');
    }
  }

  static Future<void> _saveToDisk({
    required List<dynamic> rawProducts,
    required List<dynamic> rawCategories,
    required List<dynamic> rawBanners,
  }) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(
        _cacheKey,
        jsonEncode({
          'products': rawProducts,
          'categories': rawCategories,
          'banners': rawBanners,
          'savedAt': DateTime.now().millisecondsSinceEpoch,
        }),
      );
    } catch (e) {
      debugPrint('Catalog cache disk save error: $e');
    }
  }

  static Future<bool> refreshFromServer() {
    if (_inFlightRefresh != null) {
      return _inFlightRefresh!;
    }
    _inFlightRefresh = _doRefresh().whenComplete(() {
      _inFlightRefresh = null;
    });
    return _inFlightRefresh!;
  }

  static Future<bool> _doRefresh() async {
    // 1. Try single-round-trip /api/storefront endpoint (served from backend RAM cache in <5ms)
    try {
      final res = await http
          .get(Uri.parse('${ApiConfig.baseUrl}/api/storefront'))
          .timeout(const Duration(seconds: 25));

      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body);
        if (decoded is Map && decoded['products'] is List) {
          final rawProducts = List<dynamic>.from(decoded['products'] as List);
          final rawCategories = decoded['categories'] is List
              ? List<dynamic>.from(decoded['categories'] as List)
              : <dynamic>[];
          final rawBanners = decoded['banners'] is List
              ? List<dynamic>.from(decoded['banners'] as List)
              : <dynamic>[];

          products = rawProducts;
          categoryItems = _formatCategories(rawCategories);
          banners = rawBanners
              .where((b) => b is Map && b['active'] != false)
              .toList();

          await _saveToDisk(
            rawProducts: rawProducts,
            rawCategories: rawCategories,
            rawBanners: rawBanners,
          );
          return true;
        }
      }
    } catch (_) {
      // Fall back to individual endpoints if connecting to an older backend instance
    }

    // 2. Fallback: parallel legacy requests
    try {
      final results = await Future.wait([
        http.get(Uri.parse('${ApiConfig.baseUrl}/api/categories')).timeout(const Duration(seconds: 25)),
        http.get(Uri.parse('${ApiConfig.baseUrl}/api/products')).timeout(const Duration(seconds: 25)),
        http.get(Uri.parse('${ApiConfig.baseUrl}/api/banners')).timeout(const Duration(seconds: 25)),
      ]);

      final catRes = results[0];
      final prodRes = results[1];
      final bannerRes = results[2];

      if (catRes.statusCode == 200 && prodRes.statusCode == 200) {
        final rawCategories = jsonDecode(catRes.body) as List<dynamic>;
        final rawProducts = jsonDecode(prodRes.body) as List<dynamic>;
        final rawBanners =
            bannerRes.statusCode == 200 ? (jsonDecode(bannerRes.body) as List<dynamic>) : <dynamic>[];

        products = rawProducts;
        categoryItems = _formatCategories(rawCategories);
        banners = rawBanners
            .where((b) => b is Map && b['active'] != false)
            .toList();

        await _saveToDisk(
          rawProducts: rawProducts,
          rawCategories: rawCategories,
          rawBanners: rawBanners,
        );
        return true;
      }
    } catch (e) {
      debugPrint('Catalog refresh fallback error: $e');
    }

    return false;
  }
}
