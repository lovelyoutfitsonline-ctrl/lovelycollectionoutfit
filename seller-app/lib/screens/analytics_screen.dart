import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import 'package:intl/intl.dart';
import '../api_config.dart';
import '../services/seller_auth_service.dart';
import '../theme/app_theme.dart';

class AnalyticsScreen extends StatefulWidget {
  const AnalyticsScreen({super.key});

  @override
  State<AnalyticsScreen> createState() => _AnalyticsScreenState();
}

class _AnalyticsScreenState extends State<AnalyticsScreen> {
  String _activeView = 'sales'; // 'sales', 'orders', 'products', 'rating'
  String _salesFilter = 'Day'; // 'Day', 'Month', 'Year'

  List<dynamic> _orders = [];
  List<dynamic> _products = [];
  List<dynamic> _feedback = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() => _isLoading = true);
    try {
      final ordersRes = await http.get(
        Uri.parse('${ApiConfig.baseUrl}/api/orders'),
        headers: SellerAuthService.authHeaders(),
      );
      if (ordersRes.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      final productsRes = await http.get(Uri.parse('${ApiConfig.baseUrl}/api/products'));
      final feedbackRes = await http.get(Uri.parse('${ApiConfig.baseUrl}/api/feedback'));

      if (ordersRes.statusCode == 200 &&
          productsRes.statusCode == 200 &&
          feedbackRes.statusCode == 200) {
        if (mounted) {
          setState(() {
            _orders = jsonDecode(ordersRes.body);
            _products = jsonDecode(productsRes.body);
            _feedback = jsonDecode(feedbackRes.body);
            _isLoading = false;
          });
        }
      } else if (mounted) {
        setState(() => _isLoading = false);
      }
    } catch (e) {
      debugPrint('Error fetching analytics: $e');
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  double get _totalSales {
    double sum = 0;
    for (var order in _orders) {
      sum += (order['total'] ?? order['totalAmount'] ?? 0).toDouble();
    }
    return sum;
  }

  double get _averageRating {
    if (_feedback.isEmpty) return 0.0;
    double sum = 0;
    for (var f in _feedback) {
      sum += (f['rating'] ?? 0.0).toDouble();
    }
    return sum / _feedback.length;
  }

  double get _satisfactionPercentage {
    if (_feedback.isEmpty) return 0.0;
    int satisfiedCount = 0;
    for (var f in _feedback) {
      if ((f['rating'] ?? 0) >= 4) {
        satisfiedCount++;
      }
    }
    return (satisfiedCount / _feedback.length) * 100;
  }

  Map<String, double> _getChartData() {
    if (_salesFilter == 'Day') {
      final data = {
        'Mon': 0.0,
        'Tue': 0.0,
        'Wed': 0.0,
        'Thu': 0.0,
        'Fri': 0.0,
        'Sat': 0.0,
        'Sun': 0.0,
      };
      final weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      for (var order in _orders) {
        if (order['orderDate'] != null) {
          try {
            final date = DateTime.parse(order['orderDate']).toLocal();
            final weekdayIndex = date.weekday - 1;
            if (weekdayIndex >= 0 && weekdayIndex < 7) {
              final key = weekdays[weekdayIndex];
              final amt = (order['total'] ?? order['totalAmount'] ?? 0).toDouble();
              data[key] = (data[key] ?? 0.0) + amt;
            }
          } catch (_) {}
        }
      }
      return data;
    } else if (_salesFilter == 'Month') {
      final data = {
        'Jan': 0.0, 'Feb': 0.0, 'Mar': 0.0, 'Apr': 0.0, 'May': 0.0, 'Jun': 0.0,
        'Jul': 0.0, 'Aug': 0.0, 'Sep': 0.0, 'Oct': 0.0, 'Nov': 0.0, 'Dec': 0.0,
      };
      final months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
      ];
      for (var order in _orders) {
        if (order['orderDate'] != null) {
          try {
            final date = DateTime.parse(order['orderDate']).toLocal();
            final monthIndex = date.month - 1;
            if (monthIndex >= 0 && monthIndex < 12) {
              final key = months[monthIndex];
              final amt = (order['total'] ?? order['totalAmount'] ?? 0).toDouble();
              data[key] = (data[key] ?? 0.0) + amt;
            }
          } catch (_) {}
        }
      }
      return data;
    } else {
      final currentYear = DateTime.now().year;
      final data = <String, double>{};
      for (int i = currentYear - 4; i <= currentYear; i++) {
        data[i.toString()] = 0.0;
      }
      for (var order in _orders) {
        if (order['orderDate'] != null) {
          try {
            final date = DateTime.parse(order['orderDate']).toLocal();
            final yearStr = date.year.toString();
            if (data.containsKey(yearStr)) {
              final amt = (order['total'] ?? order['totalAmount'] ?? 0).toDouble();
              data[yearStr] = (data[yearStr] ?? 0.0) + amt;
            }
          } catch (_) {}
        }
      }
      return data;
    }
  }

  @override
  Widget build(BuildContext context) {
    final currencyFormat = NumberFormat.currency(locale: 'HI', symbol: '₹', decimalDigits: 0);
    final salesDisplay = currencyFormat.format(_totalSales);
    final ordersDisplay = _orders.length.toString();
    final productsDisplay = _products.length.toString();
    final ratingDisplay = _feedback.isNotEmpty ? _averageRating.toStringAsFixed(1) : '—';
    final double screenWidth = MediaQuery.of(context).size.width;

    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: AppBar(
        backgroundColor: AppColors.navyHeader,
        elevation: 0,
        title: const Text('Analysis'),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: AppColors.gold.withValues(alpha: 0.45)),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded, size: 21, color: AppColors.gold),
            onPressed: _fetchData,
            tooltip: 'Refresh',
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.gold))
          : RefreshIndicator(
              color: AppColors.gold,
              backgroundColor: AppColors.surface,
              onRefresh: _fetchData,
              child: SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 18, 16, 140),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    screenWidth > 850
                        ? Row(
                            children: [
                              Expanded(
                                child: _buildSelectableStatCard(
                                  title: 'Total Sales',
                                  value: salesDisplay,
                                  icon: Icons.payments_outlined,
                                  viewKey: 'sales',
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: _buildSelectableStatCard(
                                  title: 'Orders',
                                  value: ordersDisplay,
                                  icon: Icons.shopping_bag_outlined,
                                  viewKey: 'orders',
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: _buildSelectableStatCard(
                                  title: 'Rating',
                                  value: ratingDisplay,
                                  icon: Icons.star_outline_rounded,
                                  viewKey: 'rating',
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: _buildSelectableStatCard(
                                  title: 'Products',
                                  value: productsDisplay,
                                  icon: Icons.inventory_2_outlined,
                                  viewKey: 'products',
                                ),
                              ),
                            ],
                          )
                        : Column(
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: _buildSelectableStatCard(
                                      title: 'Total Sales',
                                      value: salesDisplay,
                                      icon: Icons.payments_outlined,
                                      viewKey: 'sales',
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: _buildSelectableStatCard(
                                      title: 'Orders',
                                      value: ordersDisplay,
                                      icon: Icons.shopping_bag_outlined,
                                      viewKey: 'orders',
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 12),
                              Row(
                                children: [
                                  Expanded(
                                    child: _buildSelectableStatCard(
                                      title: 'Rating',
                                      value: ratingDisplay,
                                      icon: Icons.star_outline_rounded,
                                      viewKey: 'rating',
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: _buildSelectableStatCard(
                                      title: 'Products',
                                      value: productsDisplay,
                                      icon: Icons.inventory_2_outlined,
                                      viewKey: 'products',
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                    const SizedBox(height: 18),
                    _buildDetailSection(),
                  ],
                ),
              ),
            ),
    );
  }

  Widget _buildSelectableStatCard({
    required String title,
    required String value,
    required IconData icon,
    required String viewKey,
  }) {
    final isSelected = _activeView == viewKey;
    return GestureDetector(
      onTap: () {
        setState(() {
          _activeView = viewKey;
        });
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.all(15),
        decoration: BoxDecoration(
          color: isSelected ? AppColors.gold : AppColors.surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: isSelected ? AppColors.goldBright : AppColors.border,
          ),
          boxShadow: isSelected
              ? [
                  BoxShadow(
                    color: AppColors.gold.withValues(alpha: 0.35),
                    blurRadius: 16,
                  ),
                ]
              : null,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              icon,
              color: isSelected ? AppColors.onGold : AppColors.gold,
              size: 19,
            ),
            const SizedBox(height: 12),
            Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 21,
                fontWeight: FontWeight.w800,
                color: isSelected ? AppColors.onGold : AppColors.goldBright,
                letterSpacing: -0.4,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              title,
              style: TextStyle(
                fontSize: 12,
                color: isSelected ? AppColors.onGold.withValues(alpha: 0.78) : AppColors.inkMuted,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDetailSection() {
    switch (_activeView) {
      case 'sales':
        return _buildSalesGraphView();
      case 'orders':
        return _buildOrdersListView();
      case 'products':
        return _buildProductsListView();
      case 'rating':
        return _buildRatingView();
      default:
        return const SizedBox.shrink();
    }
  }

  Widget _buildSalesGraphView() {
    final chartData = _getChartData();
    final maxValue = chartData.values.reduce((a, b) => a > b ? a : b);

    return Container(
      padding: const EdgeInsets.all(18),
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
              const Expanded(
                child: Text(
                  'Revenue',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                    color: AppColors.ink,
                  ),
                ),
              ),
              Container(
                decoration: BoxDecoration(
                  color: AppColors.surfaceSubtle,
                  borderRadius: BorderRadius.circular(8),
                ),
                padding: const EdgeInsets.all(3),
                child: Row(
                  children: ['Day', 'Month', 'Year'].map((tab) {
                    final isTabActive = _salesFilter == tab;
                    return GestureDetector(
                      onTap: () {
                        setState(() {
                          _salesFilter = tab;
                        });
                      },
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 160),
                        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
                        decoration: BoxDecoration(
                          color: isTabActive ? AppColors.gold : Colors.transparent,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          tab,
                          style: TextStyle(
                            color: isTabActive ? AppColors.onGold : AppColors.inkSecondary,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ),
            ],
          ),
          const SizedBox(height: 24),
          SizedBox(
            height: 175,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: chartData.entries.map((entry) {
                final barHeightFactor = maxValue > 0 ? entry.value / maxValue : 0.0;
                final hasValue = entry.value > 0;
                return Expanded(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      Text(
                        hasValue
                            ? (entry.value >= 1000
                                ? '₹${(entry.value / 1000).toStringAsFixed(1)}k'
                                : '₹${entry.value.toInt()}')
                            : '',
                        style: const TextStyle(
                          color: AppColors.inkSecondary,
                          fontWeight: FontWeight.w600,
                          fontSize: 9,
                        ),
                      ),
                      const SizedBox(height: 5),
                      Expanded(
                        child: FractionallySizedBox(
                          heightFactor: hasValue ? barHeightFactor.clamp(0.08, 1.0) : 0.04,
                          child: Container(
                            margin: EdgeInsets.symmetric(
                              horizontal: chartData.length > 7 ? 2.5 : 6,
                            ),
                            decoration: BoxDecoration(
                              color: hasValue ? AppColors.gold : AppColors.surfaceSubtle,
                              borderRadius: const BorderRadius.vertical(top: Radius.circular(5)),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        entry.key,
                        style: const TextStyle(
                          color: AppColors.inkMuted,
                          fontSize: 10,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 16),
          const Divider(height: 1),
          const SizedBox(height: 12),
          Text(
            'Calculated from ${_orders.length} recorded ${_orders.length == 1 ? 'order' : 'orders'} by ${_salesFilter.toLowerCase()}.',
            style: const TextStyle(color: AppColors.inkMuted, fontSize: 12),
          ),
        ],
      ),
    );
  }

  Widget _buildOrdersListView() {
    if (_orders.isEmpty) {
      return _buildEmptyState('No orders received yet.');
    }

    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Orders (${_orders.length})',
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w600,
              color: AppColors.ink,
            ),
          ),
          const SizedBox(height: 12),
          ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: _orders.length,
            separatorBuilder: (_, __) => const Divider(height: 1),
            itemBuilder: (context, index) {
              final order = _orders[index];
              final dateString = order['orderDate'] != null
                  ? DateTime.parse(order['orderDate']).toLocal().toString().split('.')[0]
                  : 'Just now';
              final items = order['items'] as List<dynamic>? ?? [];
              final status = order['status'] ?? 'Processing';

              return Theme(
                data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
                child: ExpansionTile(
                  tilePadding: const EdgeInsets.symmetric(vertical: 4),
                  childrenPadding: const EdgeInsets.only(bottom: 12),
                  iconColor: AppColors.gold,
                  title: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Order #${order['orderId']}',
                        style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14,
                          color: AppColors.ink,
                        ),
                      ),
                      _statusChip(status),
                    ],
                  ),
                  subtitle: Padding(
                    padding: const EdgeInsets.only(top: 3),
                    child: Text(
                      '${order['customerName'] ?? 'Customer'} · ₹${order['total'] ?? order['totalAmount']} · $dateString',
                      style: const TextStyle(color: AppColors.inkMuted, fontSize: 12),
                    ),
                  ),
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.location_on_outlined, size: 14, color: AppColors.inkMuted),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            order['customerAddress'] ?? 'No address',
                            style: const TextStyle(fontSize: 12, color: AppColors.inkSecondary),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    ...items.map((item) {
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                '${item['name']} · Size ${item['size'] ?? 'N/A'}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w500,
                                  color: AppColors.ink,
                                ),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            Text(
                              'Qty ${item['quantity'] ?? 1}',
                              style: const TextStyle(fontSize: 12, color: AppColors.inkMuted),
                            ),
                          ],
                        ),
                      );
                    }),
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildProductsListView() {
    if (_products.isEmpty) {
      return _buildEmptyState('No products in your catalog yet.');
    }

    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Catalog Products (${_products.length})',
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w600,
              color: AppColors.ink,
            ),
          ),
          const SizedBox(height: 12),
          ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: _products.length,
            separatorBuilder: (_, __) => const Divider(height: 1),
            itemBuilder: (context, index) {
              final product = _products[index];
              final imgUrl = resolveMediaUrl(
                (product['thumbnailUrl'] ?? product['image'])?.toString(),
              );
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: Row(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: Container(
                        width: 48,
                        height: 56,
                        color: AppColors.surfaceSubtle,
                        child: imgUrl.isNotEmpty
                            ? Image.network(
                                imgUrl,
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
                            product['name'] ?? 'Unnamed Product',
                            style: const TextStyle(
                              fontWeight: FontWeight.w500,
                              fontSize: 14,
                              color: AppColors.ink,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            product['category'] ?? 'General',
                            style: const TextStyle(color: AppColors.inkMuted, fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '₹${product['price']}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 14,
                        color: AppColors.gold,
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildRatingView() {
    final ratingDisplay =
        _feedback.isNotEmpty ? '${_averageRating.toStringAsFixed(1)} / 5.0' : 'No ratings yet';
    final satisfactionDisplay = _feedback.isNotEmpty
        ? '${_satisfactionPercentage.toStringAsFixed(0)}% positive across ${_feedback.length} ${_feedback.length == 1 ? 'review' : 'reviews'}.'
        : 'Customer reviews and ratings will appear here.';

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Store Rating',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: AppColors.ink),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: AppColors.warningBg,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.warningBorder),
                ),
                child: const Icon(Icons.star_rounded, color: AppColors.warning, size: 24),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      ratingDisplay,
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w700,
                        color: AppColors.ink,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      satisfactionDisplay,
                      style: const TextStyle(color: AppColors.inkSecondary, fontSize: 12),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState(String message) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 20),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Text(
        message,
        style: const TextStyle(color: AppColors.inkMuted, fontSize: 13),
        textAlign: TextAlign.center,
      ),
    );
  }

  Widget _statusChip(String status) {
    final s = status.toLowerCase();
    final isSuccess = s == 'shipped' || s == 'delivered';
    final isWarning = s == 'packed';

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: isSuccess
            ? AppColors.successBg
            : isWarning
                ? AppColors.warningBg
                : AppColors.surfaceSubtle,
        borderRadius: BorderRadius.circular(6),
        border: Border.all(
          color: isSuccess
              ? AppColors.successBorder
              : isWarning
                  ? AppColors.warningBorder
                  : AppColors.border,
        ),
      ),
      child: Text(
        status,
        style: TextStyle(
          color: isSuccess
              ? AppColors.success
              : isWarning
                  ? AppColors.warning
                  : AppColors.inkSecondary,
          fontWeight: FontWeight.w600,
          fontSize: 11,
        ),
      ),
    );
  }
}
