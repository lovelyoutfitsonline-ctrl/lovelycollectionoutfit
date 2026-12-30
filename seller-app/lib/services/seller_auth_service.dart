import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import '../api_config.dart';
import '../screens/seller_login_screen.dart';

class SellerAuthResult {
  final bool ok;
  final String? error;

  const SellerAuthResult({required this.ok, this.error});
}

class SellerAuthService {
  static const String _tokenStorageKey = 'lovely_seller_admin_jwt';
  static const FlutterSecureStorage _storage = FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
  );

  static String? _token;

  static bool get isAuthenticated =>
      _token != null && _token!.isNotEmpty && !_isJwtExpired(_token!);

  static String? get token => isAuthenticated ? _token : null;

  static Future<bool> init() async {
    try {
      final saved = await _storage.read(key: _tokenStorageKey);
      if (saved != null && saved.isNotEmpty && !_isJwtExpired(saved)) {
        _token = saved;
        return true;
      }
      if (saved != null) {
        await _storage.delete(key: _tokenStorageKey);
      }
    } catch (e) {
      debugPrint('Secure storage read error: $e');
    }
    _token = null;
    return false;
  }

  static bool _isJwtExpired(String jwt) {
    try {
      final parts = jwt.split('.');
      if (parts.length != 3) return true;
      final normalized = base64Url.normalize(parts[1]);
      final payload = jsonDecode(utf8.decode(base64Url.decode(normalized)));
      if (payload is! Map || payload['exp'] == null) return true;
      final expSeconds = (payload['exp'] as num).toInt();
      final nowSeconds = DateTime.now().millisecondsSinceEpoch ~/ 1000;
      return nowSeconds >= (expSeconds - 30);
    } catch (_) {
      return true;
    }
  }

  static Map<String, String> authHeaders({
    bool json = false,
    Map<String, String>? extra,
  }) {
    final headers = <String, String>{};
    if (json) {
      headers['Content-Type'] = 'application/json';
    }
    final activeToken = token;
    if (activeToken != null && activeToken.isNotEmpty) {
      headers['Authorization'] = 'Bearer $activeToken';
    }
    if (extra != null) {
      headers.addAll(extra);
    }
    return headers;
  }

  static Future<SellerAuthResult> login(String adminKey) async {
    final trimmed = adminKey.trim();
    if (trimmed.isEmpty) {
      return const SellerAuthResult(
        ok: false,
        error: 'Please enter your Admin Access Key.',
      );
    }

    try {
      final res = await http
          .post(
            Uri.parse('${ApiConfig.baseUrl}/api/media/admin/login'),
            headers: const {'Content-Type': 'application/json'},
            body: jsonEncode({'adminKey': trimmed}),
          )
          .timeout(const Duration(seconds: 25));

      Map<String, dynamic>? body;
      try {
        final decoded = jsonDecode(res.body);
        if (decoded is Map<String, dynamic>) body = decoded;
      } catch (_) {}

      if (res.statusCode == 200 && body != null && body['token'] is String) {
        final issuedToken = (body['token'] as String).trim();
        if (issuedToken.isNotEmpty) {
          _token = issuedToken;
          await _storage.write(key: _tokenStorageKey, value: issuedToken);
          return const SellerAuthResult(ok: true);
        }
      }

      final message = body?['message']?.toString();
      if (res.statusCode == 401 || res.statusCode == 403) {
        return SellerAuthResult(
          ok: false,
          error: message ?? 'Invalid Admin Access Key.',
        );
      }
      if (res.statusCode == 429) {
        return SellerAuthResult(
          ok: false,
          error: message ?? 'Too many login attempts. Please wait a few minutes.',
        );
      }
      return SellerAuthResult(
        ok: false,
        error: message ?? 'Sign-in failed (${res.statusCode}). Please try again.',
      );
    } catch (_) {
      return const SellerAuthResult(
        ok: false,
        error: 'Unable to reach server. Check your internet connection and try again.',
      );
    }
  }

  static Future<void> logout() async {
    _token = null;
    try {
      await _storage.delete(key: _tokenStorageKey);
    } catch (e) {
      debugPrint('Secure storage delete error: $e');
    }
  }

  static Future<void> handleUnauthorized(BuildContext context) async {
    await logout();
    if (!context.mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(
        builder: (_) => const SellerLoginScreen(sessionExpired: true),
      ),
      (route) => false,
    );
  }
}
