import 'dart:async';
import 'dart:convert';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';
import 'package:http/http.dart' as http;
import 'add_product_screen.dart';
import 'orders_screen.dart';
import 'main_screen.dart';
import 'customer_management_screen.dart';
import 'seller_login_screen.dart';
import '../api_config.dart';
import '../services/catalog_cache_service.dart';
import '../services/seller_auth_service.dart';
import '../theme/app_theme.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  List<dynamic> _products = [];
  List<dynamic> _banners = [];
  List<Map<String, String>> _categoryItems = [
    {'name': 'All', 'image': ''},
  ];
  bool _isLoading = true;
  String _activeCategory = 'All';
  final Set<String> _favoriteProductIds = {};

  final PageController _bannerController = PageController();
  int _currentBannerIndex = 0;
  Timer? _bannerTimer;

  @override
  void initState() {
    super.initState();
    // Instant 0ms render from in-memory / disk catalog cache while live refresh runs silently
    if (CatalogCacheService.hasCachedData) {
      _products = List<dynamic>.from(CatalogCacheService.products);
      _banners = List<dynamic>.from(CatalogCacheService.banners);
      _categoryItems = List<Map<String, String>>.from(CatalogCacheService.categoryItems);
      _isLoading = false;
      _startBannerTimer();
    }
    _hydrateAndRefresh();
  }

  Future<void> _hydrateAndRefresh() async {
    if (!CatalogCacheService.hasCachedData) {
      await CatalogCacheService.loadFromDisk();
      if (mounted && CatalogCacheService.hasCachedData) {
        setState(() {
          _products = List<dynamic>.from(CatalogCacheService.products);
          _banners = List<dynamic>.from(CatalogCacheService.banners);
          _categoryItems = List<Map<String, String>>.from(CatalogCacheService.categoryItems);
          _isLoading = false;
        });
        _startBannerTimer();
      }
    }
    await _fetchData();
  }

  @override
  void dispose() {
    _bannerTimer?.cancel();
    _bannerController.dispose();
    super.dispose();
  }

  void _startBannerTimer() {
    _bannerTimer?.cancel();
    if (_banners.length <= 1) return;
    _bannerTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted || !_bannerController.hasClients || _banners.length <= 1) return;
      final next = (_currentBannerIndex + 1) % _banners.length;
      _bannerController.animateToPage(
        next,
        duration: const Duration(milliseconds: 350),
        curve: Curves.easeOut,
      );
    });
  }

  Future<void> _fetchData() async {
    try {
      final updated = await CatalogCacheService.refreshFromServer();
      if (mounted) {
        setState(() {
          if (updated || CatalogCacheService.hasCachedData) {
            _categoryItems = List<Map<String, String>>.from(CatalogCacheService.categoryItems);
            _products = List<dynamic>.from(CatalogCacheService.products);
            _banners = List<dynamic>.from(CatalogCacheService.banners);
            if (_currentBannerIndex >= _banners.length) {
              _currentBannerIndex = 0;
            }
          }
          _isLoading = false;
        });
        _startBannerTimer();
      }
    } catch (e) {
      debugPrint('Error fetching data: $e');
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _deleteProduct(String id) async {
    try {
      final res = await http.delete(
        Uri.parse('${ApiConfig.baseUrl}/api/products/$id'),
        headers: SellerAuthService.authHeaders(),
      );
      if (res.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (res.statusCode == 200) {
        _fetchData();
      }
    } catch (e) {
      debugPrint('Error deleting product: $e');
    }
  }

  Future<void> _deleteCategory(String name) async {
    try {
      final res = await http.delete(
        Uri.parse('${ApiConfig.baseUrl}/api/categories/${Uri.encodeComponent(name)}'),
        headers: SellerAuthService.authHeaders(),
      );
      if (res.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (res.statusCode == 200) {
        if (_activeCategory == name && mounted) {
          setState(() {
            _activeCategory = 'All';
          });
        }
        _fetchData();
      }
    } catch (e) {
      debugPrint('Error deleting category: $e');
    }
  }

  void _confirmSignOut() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sign out'),
        content: const Text(
          'Sign out of Partner Studio on this device?',
          style: TextStyle(color: AppColors.inkSecondary, fontSize: 14),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel', style: TextStyle(color: AppColors.inkSecondary)),
          ),
          ElevatedButton(
            onPressed: () async {
              Navigator.pop(ctx);
              await SellerAuthService.logout();
              if (!mounted) return;
              Navigator.of(context).pushAndRemoveUntil(
                MaterialPageRoute(builder: (_) => const SellerLoginScreen()),
                (route) => false,
              );
            },
            style: AppTheme.goldButtonStyle(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              radius: 8,
            ),
            child: const Text('Sign Out', style: TextStyle(fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }

  void _showDeleteCategoryDialog(String categoryName) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete category'),
        content: Text(
          'Remove "$categoryName" from your catalog categories?',
          style: const TextStyle(color: AppColors.inkSecondary, fontSize: 14),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel', style: TextStyle(color: AppColors.inkSecondary)),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              _deleteCategory(categoryName);
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.danger,
              foregroundColor: Colors.white,
              elevation: 0,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final filteredCount = _activeCategory == 'All'
        ? _products.length
        : _products.where((p) => p['category'] == _activeCategory).length;

    return Scaffold(
      backgroundColor: AppColors.canvas,
      body: Container(
        decoration: const BoxDecoration(
          gradient: RadialGradient(
            center: Alignment(0, -0.8),
            radius: 1.4,
            colors: [
              Color(0xFF122140),
              AppColors.canvas,
              AppColors.navyDeep,
            ],
          ),
        ),
        child: RefreshIndicator(
          color: AppColors.gold,
          backgroundColor: AppColors.surface,
          onRefresh: _fetchData,
          child: CustomScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            slivers: [
              _buildAppBar(),
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 140),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (_banners.isNotEmpty) ...[
                        _buildGlowingBannerSlider(),
                        const SizedBox(height: 22),
                      ],
                      const Text(
                        AppTheme.categoriesHeading,
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                          color: AppColors.gold,
                          letterSpacing: 0.6,
                        ),
                      ),
                      const SizedBox(height: 12),
                      _buildCategoryList(),
                      const SizedBox(height: 22),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        crossAxisAlignment: CrossAxisAlignment.baseline,
                        textBaseline: TextBaseline.alphabetic,
                        children: [
                          const Text(
                            AppTheme.newArrivalsHeading,
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w700,
                              color: AppColors.gold,
                              letterSpacing: 0.6,
                            ),
                          ),
                          Text(
                            '$filteredCount ${filteredCount == 1 ? 'item' : 'items'}',
                            style: const TextStyle(
                              fontSize: 12.5,
                              color: AppColors.goldMuted,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      _buildProductGrid(),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildAppBar() {
    return SliverAppBar(
      pinned: true,
      backgroundColor: AppColors.navyHeader,
      elevation: 0,
      scrolledUnderElevation: 0,
      toolbarHeight: 62,
      titleSpacing: 16,
      bottom: PreferredSize(
        preferredSize: const Size.fromHeight(1),
        child: Container(
          height: 1,
          color: AppColors.gold.withValues(alpha: 0.45),
        ),
      ),
      title: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Image.asset(
            'assets/logo.png',
            width: 38,
            height: 36,
            fit: BoxFit.contain,
            errorBuilder: (context, error, stackTrace) {
              return const Icon(
                Icons.shopping_bag_outlined,
                color: AppColors.gold,
                size: 26,
              );
            },
          ),
          const SizedBox(width: 10),
          const Flexible(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'EST. 2026',
                  style: TextStyle(
                    fontSize: 8.5,
                    fontWeight: FontWeight.w600,
                    color: AppColors.goldMuted,
                    letterSpacing: 2.0,
                    height: 1.1,
                  ),
                ),
                Text(
                  AppTheme.brandName,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 17,
                    color: AppColors.gold,
                    letterSpacing: 0.4,
                    height: 1.15,
                  ),
                ),
                Text(
                  'STYLE · COMFORT · CONFIDENCE',
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 7.5,
                    fontWeight: FontWeight.w500,
                    color: AppColors.goldMuted,
                    letterSpacing: 1.4,
                    height: 1.15,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
      actions: [
        IconButton(
          onPressed: () {
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const CustomerManagementScreen(initialTab: 0)),
            );
          },
          icon: const Icon(Icons.people_outline_rounded, color: AppColors.gold, size: 22),
          tooltip: 'Customers & Moderation',
        ),
        IconButton(
          onPressed: () => _showNotificationsBottomSheet(context),
          icon: const Icon(Icons.notifications_none_rounded, color: AppColors.gold, size: 22),
          tooltip: 'Notifications',
        ),
        IconButton(
          onPressed: _confirmSignOut,
          icon: const Icon(Icons.logout_rounded, color: AppColors.goldMuted, size: 20),
          tooltip: 'Sign Out',
        ),
        const SizedBox(width: 4),
      ],
    );
  }

  Widget _buildGlowingBannerSlider() {
    return GestureDetector(
      onTap: () => MainScreen.activeState?.selectTab(3),
      child: Container(
        decoration: AppTheme.goldBannerDecoration(radius: 16),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(14.5),
          child: AspectRatio(
            aspectRatio: 16 / 9,
            child: Stack(
              fit: StackFit.expand,
              children: [
                PageView.builder(
                  controller: _bannerController,
                  itemCount: _banners.length,
                  onPageChanged: (idx) {
                    if (mounted) {
                      setState(() => _currentBannerIndex = idx);
                    }
                  },
                  itemBuilder: (context, index) {
                    final imgUrl = resolveMediaUrl(_banners[index]['image']?.toString());
                    return imgUrl.isNotEmpty
                        ? CachedNetworkImage(
                            imageUrl: imgUrl,
                            fit: BoxFit.cover,
                            fadeInDuration: const Duration(milliseconds: 120),
                            placeholder: (_, __) => Container(color: AppColors.surfaceSubtle),
                            errorWidget: (_, __, ___) => Container(
                              color: AppColors.surfaceSubtle,
                              child: const Center(
                                child: Icon(Icons.image_outlined, color: AppColors.goldMuted),
                              ),
                            ),
                          )
                        : Container(color: AppColors.surfaceSubtle);
                  },
                ),
                if (_banners.length > 1)
                  Positioned(
                    bottom: 10,
                    left: 0,
                    right: 0,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: List.generate(_banners.length, (idx) {
                        final active = idx == _currentBannerIndex;
                        return AnimatedContainer(
                          duration: const Duration(milliseconds: 220),
                          margin: const EdgeInsets.symmetric(horizontal: 3),
                          width: active ? 20 : 6,
                          height: 6,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(3),
                            color: active
                                ? AppColors.gold
                                : AppColors.gold.withValues(alpha: 0.42),
                            boxShadow: active
                                ? [
                                    BoxShadow(
                                      color: AppColors.gold.withValues(alpha: 0.75),
                                      blurRadius: 8,
                                    ),
                                  ]
                                : null,
                          ),
                        );
                      }),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildCategoryList() {
    return SizedBox(
      height: 92,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        itemCount: _categoryItems.length,
        itemBuilder: (context, index) {
          final item = _categoryItems[index];
          final category = item['name'] ?? '';
          final imageUrl = resolveMediaUrl(item['image']);
          final isSelected = _activeCategory == category;

          return Padding(
            padding: const EdgeInsets.only(right: 14),
            child: GestureDetector(
              onTap: () => setState(() => _activeCategory = category),
              onLongPress: category != 'All' ? () => _showDeleteCategoryDialog(category) : null,
              child: SizedBox(
                width: 68,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Stack(
                      clipBehavior: Clip.none,
                      children: [
                        AnimatedContainer(
                          duration: const Duration(milliseconds: 200),
                          width: 62,
                          height: 62,
                          padding: const EdgeInsets.all(2.5),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: AppColors.navyHeader,
                            border: Border.all(
                              color: isSelected
                                  ? AppColors.gold
                                  : AppColors.gold.withValues(alpha: 0.62),
                              width: isSelected ? 2.2 : 1.4,
                            ),
                            boxShadow: isSelected
                                ? [
                                    BoxShadow(
                                      color: AppColors.gold.withValues(alpha: 0.55),
                                      blurRadius: 14,
                                    ),
                                  ]
                                : null,
                          ),
                          child: ClipOval(
                            child: category == 'All'
                                ? Container(
                                    color: AppColors.surface,
                                    alignment: Alignment.center,
                                    child: Text(
                                      'All',
                                      style: TextStyle(
                                        color: isSelected
                                            ? AppColors.goldBright
                                            : AppColors.goldMuted,
                                        fontSize: 13,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  )
                                : imageUrl.isNotEmpty
                                    ? CachedNetworkImage(
                                        imageUrl: imageUrl,
                                        fit: BoxFit.cover,
                                        fadeInDuration: const Duration(milliseconds: 120),
                                        placeholder: (_, __) => Container(color: AppColors.surface),
                                        errorWidget: (_, __, ___) => Container(
                                          color: AppColors.surface,
                                          alignment: Alignment.center,
                                          child: Text(
                                            category.isNotEmpty ? category[0].toUpperCase() : 'C',
                                            style: const TextStyle(
                                              color: AppColors.gold,
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                        ),
                                      )
                                    : Container(
                                        color: AppColors.surface,
                                        alignment: Alignment.center,
                                        child: Text(
                                          category.isNotEmpty ? category[0].toUpperCase() : 'C',
                                          style: const TextStyle(
                                            color: AppColors.gold,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                      ),
                          ),
                        ),
                        if (category != 'All')
                          Positioned(
                            top: -2,
                            right: -2,
                            child: GestureDetector(
                              onTap: () => _showDeleteCategoryDialog(category),
                              child: Container(
                                width: 19,
                                height: 19,
                                decoration: BoxDecoration(
                                  color: AppColors.navyHeader,
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                    color: AppColors.gold.withValues(alpha: 0.7),
                                    width: 1,
                                  ),
                                ),
                                child: const Icon(
                                  Icons.close_rounded,
                                  size: 11,
                                  color: AppColors.gold,
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      category,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 11.5,
                        color: isSelected ? AppColors.goldBright : AppColors.inkSecondary,
                        fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildProductGrid() {
    if (_isLoading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 64),
        child: Center(child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.gold)),
      );
    }

    final filteredProducts = _activeCategory == 'All'
        ? _products
        : _products.where((p) => p['category'] == _activeCategory).toList();

    if (filteredProducts.isEmpty) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: 56, horizontal: 24),
        decoration: AppTheme.goldCardDecoration(radius: 16),
        child: Column(
          children: [
            const Icon(Icons.inventory_2_outlined, size: 32, color: AppColors.gold),
            const SizedBox(height: 12),
            Text(
              _products.isEmpty ? 'No products added yet' : 'No products in $_activeCategory',
              style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: AppColors.ink,
              ),
            ),
            const SizedBox(height: 4),
            const Text(
              'Tap the + button below to add your first item.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12, color: AppColors.inkMuted),
            ),
          ],
        ),
      );
    }

    final double screenWidth = MediaQuery.of(context).size.width;
    int crossAxisCount = 2;
    double childAspectRatio = 0.64;

    if (screenWidth > 1400) {
      crossAxisCount = 6;
      childAspectRatio = 0.70;
    } else if (screenWidth > 1000) {
      crossAxisCount = 4;
      childAspectRatio = 0.66;
    } else if (screenWidth > 600) {
      crossAxisCount = 3;
      childAspectRatio = 0.65;
    }

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: crossAxisCount,
        childAspectRatio: childAspectRatio,
        crossAxisSpacing: 12,
        mainAxisSpacing: 14,
      ),
      itemCount: filteredProducts.length,
      itemBuilder: (context, index) {
        return _buildProductCard(filteredProducts[index]);
      },
    );
  }

  Widget _buildProductCard(Map<String, dynamic> product) {
    final String productId = product['_id']?.toString() ?? product['id']?.toString() ?? '';
    final String productName = product['name'] ?? 'Product';
    final String category = product['category']?.toString() ?? '';
    final String imageUrl = resolveMediaUrl(
      (product['thumbnailUrl'] ?? product['image'])?.toString(),
    );
    final String shareUrl = '${ApiConfig.storefrontUrl}/product/$productId';
    final bool isLiked = _favoriteProductIds.contains(productId);

    return Container(
      decoration: AppTheme.goldCardDecoration(radius: 16),
      padding: const EdgeInsets.all(7),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(11),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Container(
                    color: AppColors.navyHeader,
                    child: imageUrl.isNotEmpty
                        ? CachedNetworkImage(
                            imageUrl: imageUrl,
                            fit: BoxFit.cover,
                            fadeInDuration: const Duration(milliseconds: 120),
                            placeholder: (_, __) => Container(color: AppColors.surfaceSubtle),
                            errorWidget: (_, __, ___) => const Center(
                              child: Icon(Icons.image_outlined, color: AppColors.goldMuted, size: 28),
                            ),
                          )
                        : const Center(
                            child: Icon(Icons.image_outlined, color: AppColors.goldMuted, size: 28),
                          ),
                  ),
                  Positioned(
                    top: 7,
                    right: 7,
                    child: Column(
                      children: [
                        _overlayIconButton(
                          icon: isLiked ? Icons.favorite_rounded : Icons.favorite_border_rounded,
                          color: isLiked ? AppColors.danger : AppColors.gold,
                          onTap: () {
                            setState(() {
                              if (isLiked) {
                                _favoriteProductIds.remove(productId);
                              } else {
                                _favoriteProductIds.add(productId);
                              }
                            });
                          },
                        ),
                        const SizedBox(height: 6),
                        _overlayIconButton(
                          icon: Icons.share_outlined,
                          color: AppColors.gold,
                          onTap: () async {
                            final shareText = 'Check out $productName on ${AppTheme.brandName}\n$shareUrl';
                            try {
                              await Share.share(shareText, subject: productName);
                            } catch (e) {
                              Clipboard.setData(ClipboardData(text: shareUrl));
                              if (mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('Product link copied')),
                                );
                              }
                            }
                          },
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(4, 9, 0, 2),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (category.isNotEmpty)
                        Text(
                          category,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 10.5,
                            color: AppColors.inkMuted,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      Text(
                        productName,
                        style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 13,
                          color: AppColors.ink,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '₹${product['price']}',
                        style: const TextStyle(
                          color: AppColors.gold,
                          fontWeight: FontWeight.w800,
                          fontSize: 15,
                        ),
                      ),
                    ],
                  ),
                ),
                SizedBox(
                  width: 28,
                  height: 28,
                  child: PopupMenuButton<String>(
                    padding: EdgeInsets.zero,
                    icon: const Icon(Icons.more_vert_rounded, size: 18, color: AppColors.goldMuted),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                      side: const BorderSide(color: AppColors.border),
                    ),
                    color: AppColors.surface,
                    elevation: 4,
                    onSelected: (value) async {
                      if (value == 'edit') {
                        final result = await Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (context) => AddProductScreen(
                              isEditing: true,
                              product: product,
                            ),
                          ),
                        );
                        if (result == true) {
                          _fetchData();
                        }
                      } else if (value == 'delete') {
                        _showDeleteConfirmDialog(product['_id']);
                      }
                    },
                    itemBuilder: (BuildContext context) => const [
                      PopupMenuItem<String>(
                        value: 'edit',
                        child: Text('Edit', style: TextStyle(fontSize: 13, color: AppColors.ink)),
                      ),
                      PopupMenuItem<String>(
                        value: 'delete',
                        child: Text('Delete', style: TextStyle(fontSize: 13, color: AppColors.danger)),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _overlayIconButton({
    required IconData icon,
    required Color color,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 30,
        height: 30,
        decoration: BoxDecoration(
          color: AppColors.canvas.withValues(alpha: 0.85),
          shape: BoxShape.circle,
          border: Border.all(color: AppColors.gold.withValues(alpha: 0.78), width: 1.1),
        ),
        child: Icon(icon, size: 15, color: color),
      ),
    );
  }

  void _showDeleteConfirmDialog(String productId) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete product'),
        content: const Text(
          'This product will be removed from the storefront. This cannot be undone.',
          style: TextStyle(color: AppColors.inkSecondary, fontSize: 14),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel', style: TextStyle(color: AppColors.inkSecondary)),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              _deleteProduct(productId);
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.danger,
              foregroundColor: Colors.white,
              elevation: 0,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
  }

  void _showNotificationsBottomSheet(BuildContext context) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (context) {
        return Container(
          height: MediaQuery.of(context).size.height * 0.72,
          decoration: BoxDecoration(
            color: AppColors.navyHeader,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
            border: Border(
              top: BorderSide(color: AppColors.gold.withValues(alpha: 0.55), width: 1.2),
            ),
          ),
          child: Column(
            children: [
              const SizedBox(height: 10),
              Container(
                width: 36,
                height: 4,
                decoration: BoxDecoration(
                  color: AppColors.border,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 12, 10),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Notifications',
                      style: TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w700,
                        color: AppColors.gold,
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, color: AppColors.goldMuted, size: 20),
                      onPressed: () => Navigator.pop(context),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: FutureBuilder<List<dynamic>>(
                  future: _fetchRecentOrdersForNotifications(),
                  builder: (context, snapshot) {
                    if (snapshot.connectionState == ConnectionState.waiting) {
                      return const Center(
                        child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.gold),
                      );
                    } else if (snapshot.hasError) {
                      return const Center(
                        child: Text(
                          'Could not load notifications',
                          style: TextStyle(color: AppColors.inkMuted),
                        ),
                      );
                    } else if (!snapshot.hasData || snapshot.data!.isEmpty) {
                      return const Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.notifications_none_rounded, size: 36, color: AppColors.goldMuted),
                            SizedBox(height: 10),
                            Text(
                              'No new notifications',
                              style: TextStyle(
                                color: AppColors.inkSecondary,
                                fontSize: 14,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      );
                    }

                    final notifications = snapshot.data!;

                    return ListView.separated(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      itemCount: notifications.length,
                      separatorBuilder: (_, __) => const Divider(height: 1, indent: 20, endIndent: 20),
                      itemBuilder: (context, index) {
                        final order = notifications[index];
                        final items = order['items'] as List<dynamic>? ?? [];
                        final firstItem = items.isNotEmpty ? items[0] : null;
                        final itemsCount = items.length;
                        final isNew = order['status'] == 'Processing';

                        return InkWell(
                          onTap: () {
                            Navigator.pop(context);
                            Navigator.push(
                              context,
                              MaterialPageRoute(builder: (context) => const OrdersScreen()),
                            );
                          },
                          child: Container(
                            color: isNew ? AppColors.surface : Colors.transparent,
                            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  width: 36,
                                  height: 36,
                                  decoration: BoxDecoration(
                                    color: isNew ? AppColors.gold : AppColors.surfaceSubtle,
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Icon(
                                    Icons.shopping_bag_outlined,
                                    color: isNew ? AppColors.onGold : AppColors.gold,
                                    size: 18,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                        children: [
                                          Text(
                                            isNew ? 'New order placed' : 'Order received',
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w700,
                                              fontSize: 14,
                                              color: AppColors.goldBright,
                                            ),
                                          ),
                                          if (isNew)
                                            Container(
                                              width: 7,
                                              height: 7,
                                              decoration: const BoxDecoration(
                                                color: AppColors.danger,
                                                shape: BoxShape.circle,
                                              ),
                                            ),
                                        ],
                                      ),
                                      const SizedBox(height: 3),
                                      Text(
                                        'Order #${order['orderId']} · ₹${order['total']}',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w600,
                                          fontSize: 13,
                                          color: AppColors.ink,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        firstItem != null
                                            ? '${firstItem['name']} (Size ${firstItem['size']}${itemsCount > 1 ? ' +${itemsCount - 1} more' : ''})'
                                            : 'Order items',
                                        style: const TextStyle(color: AppColors.inkSecondary, fontSize: 12),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        order['orderDate'] != null
                                            ? DateTime.parse(order['orderDate']).toLocal().toString().split('.')[0]
                                            : 'Just now',
                                        style: const TextStyle(color: AppColors.inkMuted, fontSize: 11),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Future<List<dynamic>> _fetchRecentOrdersForNotifications() async {
    try {
      final response = await http.get(
        Uri.parse('${ApiConfig.baseUrl}/api/orders'),
        headers: SellerAuthService.authHeaders(),
      );
      if (response.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return [];
      }
      if (response.statusCode == 200) {
        return jsonDecode(response.body);
      }
      return [];
    } catch (e) {
      debugPrint('Error fetching notifications: $e');
      return [];
    }
  }
}
