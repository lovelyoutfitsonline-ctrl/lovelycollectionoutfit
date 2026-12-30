import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import '../api_config.dart';
import '../services/seller_auth_service.dart';
import '../theme/app_theme.dart';
import 'customer_management_screen.dart';

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  List<dynamic> _orders = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
    _fetchOrders();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _fetchOrders() async {
    try {
      final response = await http.get(
        Uri.parse('${ApiConfig.baseUrl}/api/orders'),
        headers: SellerAuthService.authHeaders(),
      );
      if (response.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            _orders = jsonDecode(response.body);
            _isLoading = false;
          });
        }
      } else if (mounted) {
        setState(() => _isLoading = false);
      }
    } catch (e) {
      debugPrint('Error fetching orders: $e');
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _updateOrderStatus(String id, String status, {String? trackingLink}) async {
    try {
      final res = await http.put(
        Uri.parse('${ApiConfig.baseUrl}/api/orders/$id/status'),
        headers: SellerAuthService.authHeaders(json: true),
        body: jsonEncode({
          'status': status,
          'trackingLink': trackingLink ?? '',
        }),
      );
      if (res.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      _fetchOrders();
    } catch (e) {
      debugPrint('Error updating status: $e');
    }
  }

  Future<void> _toggleWebVisibility(dynamic order, bool nextVisible) async {
    final id = order['_id']?.toString() ?? '';
    if (id.isEmpty) return;
    setState(() => order['showOnPublicFeed'] = nextVisible);
    try {
      final res = await http.put(
        Uri.parse('${ApiConfig.baseUrl}/api/orders/$id/visibility'),
        headers: SellerAuthService.authHeaders(json: true),
        body: jsonEncode({'showOnPublicFeed': nextVisible}),
      );
      if (res.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (res.statusCode == 200 && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              nextVisible
                  ? 'Order shown on website Customer Orders page'
                  : 'Order hidden from website Customer Orders page',
            ),
          ),
        );
      } else if (mounted) {
        setState(() => order['showOnPublicFeed'] = !nextVisible);
      }
    } catch (e) {
      debugPrint('Error toggling visibility: $e');
      if (mounted) setState(() => order['showOnPublicFeed'] = !nextVisible);
    }
  }

  Future<void> _deleteOrder(String id) async {
    try {
      final res = await http.delete(
        Uri.parse('${ApiConfig.baseUrl}/api/orders/$id'),
        headers: SellerAuthService.authHeaders(),
      );
      if (res.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (res.statusCode == 200 && mounted) {
        setState(() => _orders.removeWhere((o) => o['_id']?.toString() == id));
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Order deleted')),
        );
      }
    } catch (e) {
      debugPrint('Error deleting order: $e');
    }
  }

  void _confirmDeleteOrder(String id, String orderNumber) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete order', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
        content: Text(
          'Permanently delete order #$orderNumber from the store and website?',
          style: const TextStyle(color: AppColors.inkSecondary, fontSize: 14),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel', style: TextStyle(color: AppColors.inkSecondary)),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              _deleteOrder(id);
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

  String _resolvedStatus(dynamic order) {
    final raw = (order['orderStatus'] ?? order['status'] ?? 'Processing').toString().trim();
    if (raw.isEmpty) return 'Processing';
    return raw;
  }

  bool _matchesTab(dynamic order, String tabStatus) {
    final s = _resolvedStatus(order).toLowerCase();
    if (tabStatus == 'Processing') {
      return s == 'processing' || s == 'pending' || s == 'confirmed';
    }
    if (tabStatus == 'Packed') {
      return s == 'packed';
    }
    if (tabStatus == 'Shipped') {
      return s == 'shipped' || s == 'delivered';
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: AppBar(
        backgroundColor: AppColors.navyHeader,
        elevation: 0,
        title: const Text('Orders'),
        actions: [
          IconButton(
            onPressed: () async {
              await Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const CustomerManagementScreen(initialTab: 1)),
              );
              _fetchOrders();
            },
            icon: const Icon(Icons.public_rounded, size: 20, color: AppColors.gold),
            tooltip: 'Manage Web Customer Orders',
          ),
          IconButton(
            onPressed: _fetchOrders,
            icon: const Icon(Icons.refresh_rounded, size: 21, color: AppColors.gold),
            tooltip: 'Refresh Orders',
          ),
          const SizedBox(width: 4),
        ],
        bottom: TabBar(
          controller: _tabController,
          labelColor: AppColors.gold,
          unselectedLabelColor: AppColors.inkMuted,
          indicatorColor: AppColors.gold,
          indicatorWeight: 2.2,
          dividerColor: AppColors.borderSubtle,
          labelStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
          unselectedLabelStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
          tabs: const [
            Tab(text: 'Pending'),
            Tab(text: 'Packed'),
            Tab(text: 'Shipped'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _buildOrderList('Processing', 'Pending'),
          _buildOrderList('Packed', 'Packed'),
          _buildOrderList('Shipped', 'Shipped'),
        ],
      ),
    );
  }

  Widget _buildOrderList(String status, String label) {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator(strokeWidth: 2));
    }

    final filteredOrders = _orders.where((order) => _matchesTab(order, status)).toList();

    if (filteredOrders.isEmpty) {
      return RefreshIndicator(
        color: AppColors.gold,
        backgroundColor: AppColors.surface,
        onRefresh: _fetchOrders,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(24),
          children: [
            const SizedBox(height: 110),
            const Icon(Icons.inventory_2_outlined, size: 34, color: AppColors.inkMuted),
            const SizedBox(height: 10),
            Text(
              'No $label orders',
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: AppColors.ink,
                fontSize: 15,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 4),
            const Text(
              'Pull down to refresh for new orders.',
              textAlign: TextAlign.center,
              style: TextStyle(color: AppColors.inkMuted, fontSize: 12),
            ),
          ],
        ),
      );
    }

    final double screenWidth = MediaQuery.of(context).size.width;

    if (screenWidth > 650) {
      int crossAxisCount = 2;
      double childAspectRatio = 1.25;

      if (screenWidth > 1400) {
        crossAxisCount = 4;
        childAspectRatio = 1.10;
      } else if (screenWidth > 1000) {
        crossAxisCount = 3;
        childAspectRatio = 1.15;
      }

      return RefreshIndicator(
        color: AppColors.gold,
        backgroundColor: AppColors.surface,
        onRefresh: _fetchOrders,
        child: GridView.builder(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 140),
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: crossAxisCount,
            childAspectRatio: childAspectRatio,
            crossAxisSpacing: 14,
            mainAxisSpacing: 14,
          ),
          itemCount: filteredOrders.length,
          itemBuilder: (context, index) => _buildOrderCard(filteredOrders[index]),
        ),
      );
    }

    return RefreshIndicator(
      color: AppColors.gold,
      backgroundColor: AppColors.surface,
      onRefresh: _fetchOrders,
      child: ListView.builder(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 140),
        itemCount: filteredOrders.length,
        itemBuilder: (context, index) => _buildOrderCard(filteredOrders[index]),
      ),
    );
  }

  Widget _buildOrderCard(dynamic order) {
    final status = _resolvedStatus(order);
    final isPending = status.toLowerCase() == 'processing' ||
        status.toLowerCase() == 'pending' ||
        status.toLowerCase() == 'confirmed';
    final isPacked = status.toLowerCase() == 'packed';
    final isShownOnWeb = order['showOnPublicFeed'] != false;
    final items = order['items'] as List<dynamic>? ?? [];
    final firstItem = items.isNotEmpty ? items[0] : null;
    final firstImage = resolveMediaUrl(firstItem?['image']?.toString());

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Order #${order['orderId']}',
                    style: const TextStyle(
                      fontWeight: FontWeight.w600,
                      fontSize: 15,
                      color: AppColors.ink,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    order['orderDate'] != null
                        ? DateTime.parse(order['orderDate']).toLocal().toString().split('.')[0]
                        : 'Recent',
                    style: const TextStyle(color: AppColors.inkMuted, fontSize: 11),
                  ),
                ],
              ),
              _statusBadge(status),
            ],
          ),
          const SizedBox(height: 14),
          if (firstItem != null)
            Row(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: Container(
                    width: 52,
                    height: 62,
                    color: AppColors.surfaceSubtle,
                    child: firstImage.isNotEmpty
                        ? Image.network(
                            firstImage,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => const Icon(
                              Icons.image_outlined,
                              size: 20,
                              color: AppColors.inkMuted,
                            ),
                          )
                        : const Icon(Icons.image_outlined, size: 20, color: AppColors.inkMuted),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        firstItem['name'] ?? 'Item',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontWeight: FontWeight.w500,
                          fontSize: 14,
                          color: AppColors.ink,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Size ${firstItem['size'] ?? 'N/A'} · Qty ${firstItem['quantity'] ?? 1}',
                        style: const TextStyle(color: AppColors.inkMuted, fontSize: 12),
                      ),
                      if (items.length > 1)
                        Padding(
                          padding: const EdgeInsets.only(top: 2),
                          child: Text(
                            '+ ${items.length - 1} more ${items.length - 1 == 1 ? 'item' : 'items'}',
                            style: const TextStyle(color: AppColors.inkSecondary, fontSize: 11),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  '₹${order['total']}',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                    color: AppColors.gold,
                  ),
                ),
              ],
            ),
          const SizedBox(height: 14),
          const Divider(height: 1),
          const SizedBox(height: 12),
          Row(
            children: [
              const Icon(Icons.person_outline_rounded, size: 15, color: AppColors.inkMuted),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  order['customerName'] ?? 'Customer',
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: AppColors.ink,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              const SizedBox(width: 10),
              const Icon(Icons.location_on_outlined, size: 15, color: AppColors.inkMuted),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  order['customerAddress'] ?? 'Address',
                  style: const TextStyle(fontSize: 12, color: AppColors.inkSecondary),
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.right,
                ),
              ),
            ],
          ),
          if (isPending || isPacked) ...[
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () => isPending
                    ? _showPackedDialog(context, order['_id'])
                    : _showTrackingDialog(context, order['_id']),
                style: AppTheme.goldButtonStyle(),
                child: Text(
                  isPending ? 'Mark as Packed' : 'Add Tracking & Ship',
                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                ),
              ),
            ),
          ],
          const SizedBox(height: 12),
          const Divider(height: 1),
          const SizedBox(height: 4),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Switch.adaptive(
                    value: isShownOnWeb,
                    activeTrackColor: AppColors.gold,
                    onChanged: (val) => _toggleWebVisibility(order, val),
                  ),
                  const SizedBox(width: 4),
                  Text(
                    isShownOnWeb ? 'Show on Web Page' : 'Hidden from Web',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      color: isShownOnWeb ? AppColors.ink : AppColors.inkMuted,
                    ),
                  ),
                ],
              ),
              IconButton(
                onPressed: () => _confirmDeleteOrder(
                  order['_id']?.toString() ?? '',
                  order['orderId']?.toString() ?? '',
                ),
                icon: const Icon(Icons.delete_outline_rounded, size: 19, color: AppColors.danger),
                tooltip: 'Delete Order',
                visualDensity: VisualDensity.compact,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _statusBadge(String status) {
    final s = status.toLowerCase();
    final isShipped = s == 'shipped' || s == 'delivered';
    final isPacked = s == 'packed';

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: isShipped
            ? AppColors.successBg
            : isPacked
                ? AppColors.warningBg
                : AppColors.surfaceSubtle,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isShipped
              ? AppColors.successBorder
              : isPacked
                  ? AppColors.warningBorder
                  : AppColors.border,
        ),
      ),
      child: Text(
        status,
        style: TextStyle(
          color: isShipped
              ? AppColors.success
              : isPacked
                  ? AppColors.warning
                  : AppColors.inkSecondary,
          fontWeight: FontWeight.w600,
          fontSize: 11,
        ),
      ),
    );
  }

  void _showPackedDialog(BuildContext context, String orderId) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Confirm packing', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
        content: const Text(
          'Mark this order as packed and ready for dispatch?',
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
              _updateOrderStatus(orderId, 'Packed');
            },
            style: AppTheme.goldButtonStyle(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10), radius: 8),
            child: const Text('Confirm', style: TextStyle(fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }

  void _showTrackingDialog(BuildContext context, String orderId) {
    final TextEditingController courierController = TextEditingController();
    final TextEditingController trackingController = TextEditingController();

    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Shipping details', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: courierController,
              decoration: AppTheme.inputDecoration(labelText: 'Courier service'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: trackingController,
              decoration: AppTheme.inputDecoration(labelText: 'Tracking number or link'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel', style: TextStyle(color: AppColors.inkSecondary)),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              _updateOrderStatus(
                orderId,
                'Shipped',
                trackingLink: '${courierController.text} - ${trackingController.text}',
              );
            },
            style: AppTheme.goldButtonStyle(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10), radius: 8),
            child: const Text('Ship Order', style: TextStyle(fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }
}
