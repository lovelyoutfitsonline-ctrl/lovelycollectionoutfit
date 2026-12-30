import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import '../api_config.dart';
import '../services/seller_auth_service.dart';
import '../theme/app_theme.dart';
import 'feedback_chat_screen.dart';

class CustomerManagementScreen extends StatefulWidget {
  final int initialTab;

  const CustomerManagementScreen({super.key, this.initialTab = 0});

  @override
  State<CustomerManagementScreen> createState() => _CustomerManagementScreenState();
}

class _CustomerManagementScreenState extends State<CustomerManagementScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;

  List<dynamic> _accounts = [];
  List<dynamic> _orders = [];
  List<dynamic> _feedbacks = [];

  bool _loadingAccounts = true;
  bool _loadingOrders = true;
  bool _loadingFeedbacks = true;

  String _accountQuery = '';
  final Set<String> _updatingOrderIds = {};

  @override
  void initState() {
    super.initState();
    _tabController = TabController(
      length: 3,
      vsync: this,
      initialIndex: widget.initialTab.clamp(0, 2),
    );
    _refreshAll();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _refreshAll() async {
    await Future.wait([
      _fetchAccounts(),
      _fetchOrders(),
      _fetchFeedbacks(),
    ]);
  }

  Future<void> _fetchAccounts() async {
    try {
      final res = await http.get(
        Uri.parse('${ApiConfig.baseUrl}/api/auth/accounts'),
        headers: SellerAuthService.authHeaders(),
      );
      if (res.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (res.statusCode == 200 && mounted) {
        setState(() {
          _accounts = jsonDecode(res.body) as List<dynamic>;
          _loadingAccounts = false;
        });
      } else if (mounted) {
        setState(() => _loadingAccounts = false);
      }
    } catch (e) {
      debugPrint('Error fetching accounts: $e');
      if (mounted) setState(() => _loadingAccounts = false);
    }
  }

  Future<void> _fetchOrders() async {
    try {
      final res = await http.get(
        Uri.parse('${ApiConfig.baseUrl}/api/orders'),
        headers: SellerAuthService.authHeaders(),
      );
      if (res.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (res.statusCode == 200 && mounted) {
        setState(() {
          _orders = jsonDecode(res.body) as List<dynamic>;
          _loadingOrders = false;
        });
      } else if (mounted) {
        setState(() => _loadingOrders = false);
      }
    } catch (e) {
      debugPrint('Error fetching orders: $e');
      if (mounted) setState(() => _loadingOrders = false);
    }
  }

  Future<void> _fetchFeedbacks() async {
    try {
      final res = await http.get(Uri.parse('${ApiConfig.baseUrl}/api/feedback'));
      if (res.statusCode == 200 && mounted) {
        setState(() {
          _feedbacks = jsonDecode(res.body) as List<dynamic>;
          _loadingFeedbacks = false;
        });
      } else if (mounted) {
        setState(() => _loadingFeedbacks = false);
      }
    } catch (e) {
      debugPrint('Error fetching feedbacks: $e');
      if (mounted) setState(() => _loadingFeedbacks = false);
    }
  }

  void _showSnack(String message, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isError ? AppColors.danger : AppColors.surface,
      ),
    );
  }

  Future<void> _deleteAccount(String id, String username) async {
    try {
      final res = await http.delete(
        Uri.parse('${ApiConfig.baseUrl}/api/auth/accounts/$id'),
        headers: SellerAuthService.authHeaders(),
      );
      if (res.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (res.statusCode == 200) {
        setState(() {
          _accounts.removeWhere((a) => a['_id']?.toString() == id);
        });
        _showSnack('Deleted @$username');
      } else {
        _showSnack('Could not delete account', isError: true);
      }
    } catch (e) {
      _showSnack('Error deleting account: $e', isError: true);
    }
  }

  Future<void> _toggleOrderVisibility(dynamic order, bool nextVisible) async {
    final id = order['_id']?.toString() ?? '';
    if (id.isEmpty || _updatingOrderIds.contains(id)) return;

    setState(() {
      _updatingOrderIds.add(id);
      order['showOnPublicFeed'] = nextVisible;
    });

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
      if (res.statusCode == 200) {
        _showSnack(
          nextVisible
              ? 'Order shown on website Customer Orders page'
              : 'Order hidden from website Customer Orders page',
        );
      } else {
        setState(() => order['showOnPublicFeed'] = !nextVisible);
        _showSnack('Could not update visibility', isError: true);
      }
    } catch (e) {
      setState(() => order['showOnPublicFeed'] = !nextVisible);
      _showSnack('Error updating order: $e', isError: true);
    } finally {
      if (mounted) {
        setState(() => _updatingOrderIds.remove(id));
      }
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
      if (res.statusCode == 200) {
        setState(() {
          _orders.removeWhere((o) => o['_id']?.toString() == id);
        });
        _showSnack('Order removed');
      } else {
        _showSnack('Could not delete order', isError: true);
      }
    } catch (e) {
      _showSnack('Error deleting order: $e', isError: true);
    }
  }

  Future<void> _deleteFeedback(String id) async {
    try {
      final res = await http.delete(
        Uri.parse('${ApiConfig.baseUrl}/api/feedback/$id'),
        headers: SellerAuthService.authHeaders(),
      );
      if (res.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (res.statusCode == 200) {
        setState(() {
          _feedbacks.removeWhere((f) => f['_id']?.toString() == id);
        });
        _showSnack('Feedback deleted');
      } else {
        _showSnack('Could not delete feedback', isError: true);
      }
    } catch (e) {
      _showSnack('Error deleting feedback: $e', isError: true);
    }
  }

  void _confirmDelete({
    required String title,
    required String body,
    required VoidCallback onConfirm,
  }) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
        content: Text(body, style: const TextStyle(color: AppColors.inkSecondary, fontSize: 14)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel', style: TextStyle(color: AppColors.inkSecondary)),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              onConfirm();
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

  String _formatDate(dynamic raw) {
    if (raw == null) return '';
    try {
      final dt = DateTime.parse(raw.toString()).toLocal();
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return '${dt.day} ${months[dt.month - 1]} ${dt.year}';
    } catch (_) {
      return '';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: AppBar(
        backgroundColor: AppColors.navyHeader,
        elevation: 0,
        title: const Text('Customers & Moderation'),
        actions: [
          IconButton(
            onPressed: _refreshAll,
            icon: const Icon(Icons.refresh_rounded, size: 21, color: AppColors.gold),
            tooltip: 'Refresh',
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
          tabs: [
            Tab(text: 'Accounts (${_accounts.length})'),
            Tab(text: 'Web Orders (${_orders.length})'),
            Tab(text: 'Feedbacks (${_feedbacks.length})'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _buildAccountsTab(),
          _buildWebOrdersTab(),
          _buildFeedbacksTab(),
        ],
      ),
    );
  }

  // TAB 1: CUSTOMER ACCOUNTS
  Widget _buildAccountsTab() {
    if (_loadingAccounts) {
      return const Center(child: CircularProgressIndicator(strokeWidth: 2));
    }

    final query = _accountQuery.trim().toLowerCase();
    final filtered = query.isEmpty
        ? _accounts
        : _accounts.where((a) {
            final hay = [a['username'], a['name'], a['phone'], a['city'], a['pincode']]
                .where((v) => v != null)
                .join(' ')
                .toLowerCase();
            return hay.contains(query);
          }).toList();

    return RefreshIndicator(
      color: AppColors.gold,
      backgroundColor: AppColors.surface,
      onRefresh: _fetchAccounts,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 40),
        children: [
          TextField(
            onChanged: (v) => setState(() => _accountQuery = v),
            decoration: AppTheme.inputDecoration(
              hintText: 'Search username, name, phone, or pincode...',
              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
            ).copyWith(
              prefixIcon: const Icon(Icons.search_rounded, size: 19, color: AppColors.inkMuted),
            ),
          ),
          const SizedBox(height: 14),
          if (filtered.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 72),
              child: Column(
                children: [
                  Icon(Icons.people_outline_rounded, size: 36, color: AppColors.inkMuted),
                  SizedBox(height: 10),
                  Text(
                    'No customer accounts found',
                    style: TextStyle(color: AppColors.ink, fontSize: 15, fontWeight: FontWeight.w600),
                  ),
                  SizedBox(height: 4),
                  Text(
                    'Registered customer accounts will appear here.',
                    style: TextStyle(color: AppColors.inkMuted, fontSize: 12),
                  ),
                ],
              ),
            )
          else
            ...filtered.map(_buildAccountCard),
        ],
      ),
    );
  }

  Widget _buildAccountCard(dynamic account) {
    final id = account['_id']?.toString() ?? '';
    final username = (account['username'] ?? 'customer').toString();
    final name = (account['name'] ?? username).toString();
    final phone = (account['phone'] ?? '').toString();
    final place = (account['place'] ?? '').toString();
    final pincode = (account['pincode'] ?? '').toString();
    final likesCount = account['likedItemsCount'] ?? 0;
    final ordersCount = account['ordersCount'] ?? 0;
    final joined = _formatDate(account['createdAt']);

    final locLabel = [place, pincode].where((s) => s.trim().isNotEmpty).join(' · ');

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                        color: AppColors.ink,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '@$username',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                        color: AppColors.inkMuted,
                      ),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: () => _confirmDelete(
                  title: 'Delete account',
                  body:
                      'Permanently delete @$username from MongoDB and Google Drive? The customer will be signed out immediately.',
                  onConfirm: () => _deleteAccount(id, username),
                ),
                icon: const Icon(Icons.delete_outline_rounded, size: 20, color: AppColors.danger),
                tooltip: 'Delete account',
                visualDensity: VisualDensity.compact,
              ),
            ],
          ),
          if (phone.isNotEmpty || locLabel.isNotEmpty) ...[
            const SizedBox(height: 10),
            if (phone.isNotEmpty)
              Row(
                children: [
                  const Icon(Icons.phone_outlined, size: 14, color: AppColors.inkMuted),
                  const SizedBox(width: 6),
                  Text(phone, style: const TextStyle(fontSize: 12.5, color: AppColors.inkSecondary)),
                ],
              ),
            if (locLabel.isNotEmpty) ...[
              const SizedBox(height: 4),
              Row(
                children: [
                  const Icon(Icons.location_on_outlined, size: 14, color: AppColors.inkMuted),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      locLabel,
                      style: const TextStyle(fontSize: 12.5, color: AppColors.inkSecondary),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
            ],
          ],
          const SizedBox(height: 12),
          const Divider(height: 1),
          const SizedBox(height: 10),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  _metaChip(Icons.favorite_border_rounded, '$likesCount likes'),
                  const SizedBox(width: 8),
                  _metaChip(Icons.shopping_bag_outlined, '$ordersCount orders'),
                ],
              ),
              if (joined.isNotEmpty)
                Text(
                  joined,
                  style: const TextStyle(fontSize: 11, color: AppColors.inkMuted),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _metaChip(IconData icon, String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: AppColors.surfaceSubtle,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: AppColors.inkSecondary),
          const SizedBox(width: 4),
          Text(
            label,
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w500,
              color: AppColors.inkSecondary,
            ),
          ),
        ],
      ),
    );
  }

  // TAB 2: WEB ORDERS SHOWCASE CONTROL
  Widget _buildWebOrdersTab() {
    if (_loadingOrders) {
      return const Center(child: CircularProgressIndicator(strokeWidth: 2));
    }

    final visibleCount = _orders.where((o) => o['showOnPublicFeed'] != false).length;
    final hiddenCount = _orders.length - visibleCount;

    return RefreshIndicator(
      color: AppColors.gold,
      backgroundColor: AppColors.surface,
      onRefresh: _fetchOrders,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 40),
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.border),
            ),
            child: Row(
              children: [
                const Icon(Icons.public_rounded, size: 18, color: AppColors.gold),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Customer Orders Page Visibility',
                        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.ink),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '$visibleCount shown on website · $hiddenCount hidden',
                        style: const TextStyle(fontSize: 11.5, color: AppColors.inkMuted),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (_orders.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 72),
              child: Column(
                children: [
                  Icon(Icons.inventory_2_outlined, size: 36, color: AppColors.inkMuted),
                  SizedBox(height: 10),
                  Text(
                    'No orders yet',
                    style: TextStyle(color: AppColors.ink, fontSize: 15, fontWeight: FontWeight.w600),
                  ),
                ],
              ),
            )
          else
            ..._orders.map(_buildWebOrderCard),
        ],
      ),
    );
  }

  Widget _buildWebOrderCard(dynamic order) {
    final id = order['_id']?.toString() ?? '';
    final customerName = (order['customerName'] ?? 'Customer').toString();
    final orderId = (order['orderId'] ?? '').toString();
    final total = order['total'] ?? 0;
    final items = order['items'] as List<dynamic>? ?? [];
    final isShown = order['showOnPublicFeed'] != false;
    final status = (order['orderStatus'] ?? order['status'] ?? 'Confirmed').toString();
    final dateStr = _formatDate(order['orderDate'] ?? order['createdAt']);

    final city = (order['customerCity'] ?? '').toString().trim();
    final state = (order['customerState'] ?? '').toString().trim();
    final pincode = (order['customerPincode'] ?? '').toString().trim();
    final placeParts = [city, state, pincode].where((s) => s.isNotEmpty).join(', ');
    final locationDisplay =
        placeParts.isNotEmpty ? placeParts : (order['customerAddress'] ?? 'India').toString();

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isShown ? AppColors.border : AppColors.borderSubtle,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      customerName,
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                        color: isShown ? AppColors.ink : AppColors.inkMuted,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      locationDisplay,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12, color: AppColors.inkSecondary),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '#$orderId · ${items.length} ${items.length == 1 ? 'item' : 'items'}${dateStr.isNotEmpty ? ' · $dateStr' : ''}',
                      style: const TextStyle(fontSize: 11, color: AppColors.inkMuted),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 10),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    '₹$total',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: AppColors.gold,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    status,
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w500,
                      color: AppColors.inkMuted,
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 12),
          const Divider(height: 1),
          const SizedBox(height: 6),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Switch.adaptive(
                    value: isShown,
                    activeTrackColor: AppColors.gold,
                    onChanged: _updatingOrderIds.contains(id)
                        ? null
                        : (val) => _toggleOrderVisibility(order, val),
                  ),
                  const SizedBox(width: 4),
                  Text(
                    isShown ? 'Shown on web page' : 'Hidden from web page',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w500,
                      color: isShown ? AppColors.ink : AppColors.inkMuted,
                    ),
                  ),
                ],
              ),
              IconButton(
                onPressed: () => _confirmDelete(
                  title: 'Delete order',
                  body: 'Remove order #$orderId permanently from database and website?',
                  onConfirm: () => _deleteOrder(id),
                ),
                icon: const Icon(Icons.delete_outline_rounded, size: 20, color: AppColors.danger),
                tooltip: 'Delete order',
                visualDensity: VisualDensity.compact,
              ),
            ],
          ),
        ],
      ),
    );
  }

  // TAB 3: CUSTOMER FEEDBACKS MODERATION
  Widget _buildFeedbacksTab() {
    if (_loadingFeedbacks) {
      return const Center(child: CircularProgressIndicator(strokeWidth: 2));
    }

    if (_feedbacks.isEmpty) {
      return RefreshIndicator(
        color: AppColors.gold,
        backgroundColor: AppColors.surface,
        onRefresh: _fetchFeedbacks,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(24),
          children: const [
            SizedBox(height: 90),
            Icon(Icons.chat_bubble_outline_rounded, size: 36, color: AppColors.inkMuted),
            SizedBox(height: 10),
            Text(
              'No customer feedbacks yet',
              textAlign: TextAlign.center,
              style: TextStyle(color: AppColors.ink, fontSize: 15, fontWeight: FontWeight.w600),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      color: AppColors.gold,
      backgroundColor: AppColors.surface,
      onRefresh: _fetchFeedbacks,
      child: ListView.builder(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 40),
        itemCount: _feedbacks.length,
        itemBuilder: (context, index) => _buildFeedbackCard(_feedbacks[index]),
      ),
    );
  }

  Widget _buildFeedbackCard(dynamic feedback) {
    final id = (feedback['_id'] ?? '').toString();
    final customerName = (feedback['customerName'] ?? 'Customer').toString();
    final comment = (feedback['comment'] ?? '').toString();
    final reply = (feedback['reply'] ?? '').toString();
    final rating = int.tryParse('${feedback['rating'] ?? 5}') ?? 5;
    final dateStr = _formatDate(feedback['createdAt'] ?? feedback['date']);

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () async {
          final updated = await Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => FeedbackChatScreen(
                feedbackId: id,
                customerName: customerName,
                initialFeedback: comment,
                reply: reply,
                time: dateStr.isNotEmpty ? dateStr : 'Recent',
              ),
            ),
          );
          if (updated == true) {
            _fetchFeedbacks();
          }
        },
        child: Padding(
          padding: const EdgeInsets.all(15),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          customerName,
                          style: const TextStyle(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w600,
                            color: AppColors.ink,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            ...List.generate(
                              5,
                              (i) => Icon(
                                Icons.star_rounded,
                                size: 13,
                                color: i < rating ? AppColors.warning : AppColors.border,
                              ),
                            ),
                            if (dateStr.isNotEmpty) ...[
                              const SizedBox(width: 8),
                              Text(
                                dateStr,
                                style: const TextStyle(fontSize: 11, color: AppColors.inkMuted),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => _confirmDelete(
                      title: 'Delete feedback',
                      body:
                          'Remove this feedback from $customerName? It will disappear from the website immediately.',
                      onConfirm: () => _deleteFeedback(id),
                    ),
                    icon: const Icon(Icons.delete_outline_rounded, size: 20, color: AppColors.danger),
                    tooltip: 'Delete feedback',
                    visualDensity: VisualDensity.compact,
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                comment,
                style: const TextStyle(
                  fontSize: 13.5,
                  color: AppColors.inkSecondary,
                  height: 1.45,
                ),
              ),
              if (reply.isNotEmpty) ...[
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
                  decoration: BoxDecoration(
                    color: AppColors.surfaceSubtle,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    'Reply: $reply',
                    style: const TextStyle(fontSize: 12, color: AppColors.inkSecondary),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
