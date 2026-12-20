import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';
import 'package:http/http.dart' as http;
import 'add_product_screen.dart';
import 'orders_screen.dart';
import 'customer_management_screen.dart';
import '../api_config.dart';
import '../theme/app_theme.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  List<dynamic> _products = [];
  bool _isLoading = true;
  String _activeCategory = 'All';
  List<String> _categories = ['All'];
  final Set<String> _favoriteProductIds = {};

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    try {
      final catRes = await http.get(Uri.parse('${ApiConfig.baseUrl}/api/categories'));
      final prodRes = await http.get(Uri.parse('${ApiConfig.baseUrl}/api/products'));

      if (catRes.statusCode == 200 && prodRes.statusCode == 200) {
        final List<dynamic> catData = jsonDecode(catRes.body);
        if (mounted) {
          setState(() {
            _categories = ['All', ...catData.map((c) => c['name'] as String)];
            _products = jsonDecode(prodRes.body);
            _isLoading = false;
          });
        }
      } else if (mounted) {
        setState(() => _isLoading = false);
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
      final res = await http.delete(Uri.parse('${ApiConfig.baseUrl}/api/products/$id'));
      if (res.statusCode == 200) {
        _fetchData();
      }
    } catch (e) {
      debugPrint('Error deleting product: $e');
    }
  }

  Future<void> _deleteCategory(String name) async {
    try {
      final res = await http.delete(Uri.parse('${ApiConfig.baseUrl}/api/categories/$name'));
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

  void _showDeleteCategoryDialog(String categoryName) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete category', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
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
      body: RefreshIndicator(
        color: AppColors.ink,
        onRefresh: _fetchData,
        child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            _buildAppBar(),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 18, 16, 140),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      children: [
                        const Text(
                          'Catalog',
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w600,
                            color: AppColors.ink,
                            letterSpacing: -0.2,
                          ),
                        ),
                        Text(
                          '$filteredCount ${filteredCount == 1 ? 'item' : 'items'}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.inkMuted,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    _buildCategoryList(),
                    const SizedBox(height: 18),
                    _buildProductGrid(),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildAppBar() {
    return SliverAppBar(
      pinned: true,
      backgroundColor: AppColors.surface,
      elevation: 0,
      scrolledUnderElevation: 0,
      titleSpacing: 16,
      bottom: const PreferredSize(
        preferredSize: Size.fromHeight(1),
        child: Divider(height: 1, color: AppColors.borderSubtle),
      ),
      title: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Image.asset(
            'assets/logo.png',
            width: 34,
            height: 34,
            fit: BoxFit.contain,
            errorBuilder: (context, error, stackTrace) {
              return const Icon(
                Icons.shopping_bag_outlined,
                color: AppColors.ink,
                size: 24,
              );
            },
          ),
          const SizedBox(width: 10),
          const Flexible(
            child: Row(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.baseline,
              textBaseline: TextBaseline.alphabetic,
              children: [
                Flexible(
                  child: Text(
                    AppTheme.brandName,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 19,
                      color: AppColors.ink,
                      letterSpacing: 0.3,
                    ),
                  ),
                ),
                SizedBox(width: 6),
                Text(
                  'Partner',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: AppColors.inkMuted,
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
          icon: const Icon(Icons.people_outline_rounded, color: AppColors.ink, size: 22),
          tooltip: 'Customers & Moderation',
        ),
        IconButton(
          onPressed: () => _showNotificationsBottomSheet(context),
          icon: const Icon(Icons.notifications_none_rounded, color: AppColors.ink, size: 22),
          tooltip: 'Notifications',
        ),
        const SizedBox(width: 6),
      ],
    );
  }

  Widget _buildCategoryList() {
    return SizedBox(
      height: 36,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        itemCount: _categories.length,
        itemBuilder: (context, index) {
          final category = _categories[index];
          final isSelected = _activeCategory == category;
          return Container(
            margin: const EdgeInsets.only(right: 8),
            decoration: BoxDecoration(
              color: isSelected ? AppColors.ink : AppColors.surface,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(
                color: isSelected ? AppColors.ink : AppColors.border,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                GestureDetector(
                  onTap: () {
                    setState(() {
                      _activeCategory = category;
                    });
                  },
                  child: Padding(
                    padding: EdgeInsets.only(
                      left: 14,
                      right: category == 'All' ? 14 : 6,
                      top: 6,
                      bottom: 6,
                    ),
                    child: Text(
                      category,
                      style: TextStyle(
                        fontSize: 13,
                        color: isSelected ? Colors.white : AppColors.inkSecondary,
                        fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                      ),
                    ),
                  ),
                ),
                if (category != 'All')
                  GestureDetector(
                    onTap: () => _showDeleteCategoryDialog(category),
                    child: Padding(
                      padding: const EdgeInsets.only(right: 8, left: 2),
                      child: Icon(
                        Icons.close_rounded,
                        size: 14,
                        color: isSelected ? Colors.white70 : AppColors.inkMuted,
                      ),
                    ),
                  ),
              ],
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
        child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
      );
    }

    final filteredProducts = _activeCategory == 'All'
        ? _products
        : _products.where((p) => p['category'] == _activeCategory).toList();

    if (filteredProducts.isEmpty) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: 56, horizontal: 24),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppColors.border),
        ),
        child: Column(
          children: [
            const Icon(Icons.inventory_2_outlined, size: 32, color: AppColors.inkMuted),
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
    double childAspectRatio = 0.66;

    if (screenWidth > 1400) {
      crossAxisCount = 6;
      childAspectRatio = 0.72;
    } else if (screenWidth > 1000) {
      crossAxisCount = 4;
      childAspectRatio = 0.68;
    } else if (screenWidth > 600) {
      crossAxisCount = 3;
      childAspectRatio = 0.67;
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
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Stack(
              fit: StackFit.expand,
              children: [
                Container(
                  color: AppColors.surfaceSubtle,
                  child: imageUrl.isNotEmpty
                      ? Image.network(
                          imageUrl,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => const Center(
                            child: Icon(Icons.image_outlined, color: AppColors.inkMuted, size: 28),
                          ),
                        )
                      : const Center(
                          child: Icon(Icons.image_outlined, color: AppColors.inkMuted, size: 28),
                        ),
                ),
                Positioned(
                  top: 8,
                  right: 8,
                  child: Column(
                    children: [
                      _overlayIconButton(
                        icon: isLiked ? Icons.favorite_rounded : Icons.favorite_border_rounded,
                        color: isLiked ? AppColors.danger : AppColors.ink,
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
                        color: AppColors.ink,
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
          Padding(
            padding: const EdgeInsets.fromLTRB(10, 9, 4, 9),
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
                            fontSize: 10,
                            color: AppColors.inkMuted,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      Text(
                        productName,
                        style: const TextStyle(
                          fontWeight: FontWeight.w500,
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
                          color: AppColors.ink,
                          fontWeight: FontWeight.w700,
                          fontSize: 14,
                        ),
                      ),
                    ],
                  ),
                ),
                SizedBox(
                  width: 30,
                  height: 30,
                  child: PopupMenuButton<String>(
                    padding: EdgeInsets.zero,
                    icon: const Icon(Icons.more_vert_rounded, size: 18, color: AppColors.inkMuted),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                      side: const BorderSide(color: AppColors.border),
                    ),
                    color: AppColors.surface,
                    elevation: 2,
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
                        child: Text('Edit', style: TextStyle(fontSize: 13)),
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
          color: Colors.white.withValues(alpha: 0.92),
          shape: BoxShape.circle,
          border: Border.all(color: AppColors.border.withValues(alpha: 0.6)),
        ),
        child: Icon(icon, size: 15, color: color),
      ),
    );
  }

  void _showDeleteConfirmDialog(String productId) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete product', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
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
          decoration: const BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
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
                        fontWeight: FontWeight.w600,
                        color: AppColors.ink,
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, color: AppColors.inkSecondary, size: 20),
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
                      return const Center(child: CircularProgressIndicator(strokeWidth: 2));
                    } else if (snapshot.hasError) {
                      return const Center(
                        child: Text('Could not load notifications', style: TextStyle(color: AppColors.inkMuted)),
                      );
                    } else if (!snapshot.hasData || snapshot.data!.isEmpty) {
                      return const Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.notifications_none_rounded, size: 36, color: AppColors.inkMuted),
                            SizedBox(height: 10),
                            Text(
                              'No new notifications',
                              style: TextStyle(color: AppColors.inkSecondary, fontSize: 14, fontWeight: FontWeight.w500),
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
                            color: isNew ? AppColors.canvas : AppColors.surface,
                            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  width: 36,
                                  height: 36,
                                  decoration: BoxDecoration(
                                    color: isNew ? AppColors.ink : AppColors.surfaceSubtle,
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Icon(
                                    Icons.shopping_bag_outlined,
                                    color: isNew ? Colors.white : AppColors.inkSecondary,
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
                                              fontWeight: FontWeight.w600,
                                              fontSize: 14,
                                              color: AppColors.ink,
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
                                          fontWeight: FontWeight.w500,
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
      final response = await http.get(Uri.parse('${ApiConfig.baseUrl}/api/orders'));
      if (response.statusCode == 200) {
        final List<dynamic> orders = jsonDecode(response.body);
        orders.sort((a, b) {
          final aDate = a['orderDate'] != null ? DateTime.parse(a['orderDate']) : DateTime.now();
          final bDate = b['orderDate'] != null ? DateTime.parse(b['orderDate']) : DateTime.now();
          return bDate.compareTo(aDate);
        });
        return orders;
      }
    } catch (e) {
      debugPrint('Error fetching notification orders: $e');
    }
    return [];
  }
}
