import 'dart:convert';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:socket_io_client/socket_io_client.dart' as IO;
import 'home_screen.dart';
import 'analytics_screen.dart';
import 'orders_screen.dart';
import 'banner_management_screen.dart';
import 'add_product_screen.dart';
import 'feedback_screen.dart';
import '../api_config.dart';
import '../services/seller_auth_service.dart';
import '../theme/app_theme.dart';

class MainScreen extends StatefulWidget {
  const MainScreen({super.key});

  static _MainScreenState? activeState;

  @override
  State<MainScreen> createState() => _MainScreenState();
}

class _MainScreenState extends State<MainScreen> {
  int _selectedIndex = 0;
  int _homeRefreshKey = 0;
  IO.Socket? _socket;

  Widget _buildCurrentScreen() {
    switch (_selectedIndex) {
      case 0:
        return HomeScreen(key: ValueKey('home_$_homeRefreshKey'));
      case 1:
        return const AnalyticsScreen();
      case 2:
        return OrdersScreen(key: ValueKey('orders_$_selectedIndex'));
      case 3:
        return const BannerManagementScreen();
      case 4:
        return const FeedbackScreen();
      default:
        return HomeScreen(key: ValueKey('home_$_homeRefreshKey'));
    }
  }

  @override
  void initState() {
    super.initState();
    MainScreen.activeState = this;
    _initSocket();
  }

  void reconnectSocket() {
    _socket?.disconnect();
    _socket?.dispose();
    _initSocket();
  }

  void selectTab(int index) {
    if (mounted) {
      setState(() => _selectedIndex = index);
    }
  }

  void _initSocket() {
    try {
      final adminToken = SellerAuthService.token ?? '';
      _socket = IO.io(
        ApiConfig.baseUrl,
        IO.OptionBuilder()
            .setTransports(['websocket', 'polling'])
            .setAuth({'token': adminToken})
            .enableAutoConnect()
            .enableReconnection()
            .build(),
      );

      _socket!.onConnect((_) {
        debugPrint('Seller App: Connected to order notification gateway.');
      });

      _socket!.onDisconnect((_) {
        debugPrint('Seller App: Disconnected from order notification gateway.');
      });

      _socket!.on('new-order', (data) {
        if (data != null) {
          Map<String, dynamic>? order;
          if (data is String) {
            try {
              order = Map<String, dynamic>.from(jsonDecode(data));
            } catch (e) {
              debugPrint('Error decoding order notification payload.');
            }
          } else if (data is Map) {
            order = Map<String, dynamic>.from(data);
          }

          if (order != null) {
            debugPrint('Seller App: New order notification received (#${order['orderId'] ?? ''}).');
            _showNewOrderNotification(order);
          }
        }
      });
    } catch (e) {
      debugPrint('Socket initialization error: $e');
    }
  }

  void _showNewOrderNotification(Map<String, dynamic> orderData) {
    final orderId = orderData['orderId'] ?? 'New Order';
    final totalAmount = orderData['totalAmount'] ?? orderData['total'] ?? 0;
    final products = orderData['products'] as List<dynamic>? ??
        orderData['items'] as List<dynamic>? ??
        [];
    final itemsCount = products.length;

    late OverlayEntry overlayEntry;

    overlayEntry = OverlayEntry(
      builder: (context) => Positioned(
        top: MediaQuery.of(context).padding.top + 12,
        left: 16,
        right: 16,
        child: Material(
          color: Colors.transparent,
          child: Container(
            decoration: AppTheme.goldBannerDecoration(
              radius: 14,
              backgroundColor: AppColors.navyHeader,
            ),
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () {
                if (overlayEntry.mounted) {
                  overlayEntry.remove();
                }
                setState(() {
                  _selectedIndex = 2;
                });
              },
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
                child: Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: AppColors.gold.withValues(alpha: 0.16),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: const Icon(
                        Icons.shopping_bag_outlined,
                        color: AppColors.gold,
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'New order received',
                                style: TextStyle(
                                  color: AppColors.goldBright,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 13,
                                ),
                              ),
                              Text(
                                'Just now',
                                style: TextStyle(
                                  color: AppColors.goldMuted,
                                  fontSize: 11,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Order #$orderId · $itemsCount item(s) · ₹$totalAmount',
                            style: const TextStyle(
                              color: AppColors.ink,
                              fontSize: 12,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    const Icon(
                      Icons.chevron_right_rounded,
                      color: AppColors.gold,
                      size: 18,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );

    Overlay.of(context).insert(overlayEntry);

    Future.delayed(const Duration(seconds: 7), () {
      if (overlayEntry.mounted) {
        overlayEntry.remove();
      }
    });
  }

  void _onItemTapped(int index) {
    setState(() {
      _selectedIndex = index;
    });
  }

  @override
  void dispose() {
    if (MainScreen.activeState == this) {
      MainScreen.activeState = null;
    }
    _socket?.disconnect();
    _socket?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      extendBody: true,
      backgroundColor: AppColors.canvas,
      body: Stack(
        children: [
          AnimatedSwitcher(
            duration: const Duration(milliseconds: 220),
            child: _buildCurrentScreen(),
          ),

          // Add Item (+) Luxury Gold Button — Right side, directly above Feedback logo
          if (_selectedIndex != 3)
            Positioned(
              right: 18,
              bottom: 92,
              child: SafeArea(
                top: false,
                child: GestureDetector(
                  onTap: () async {
                    final result = await Navigator.push(
                      context,
                      MaterialPageRoute(builder: (context) => const AddProductScreen()),
                    );
                    if (result == true) {
                      setState(() {
                        _homeRefreshKey++;
                        _selectedIndex = 0;
                      });
                    }
                  },
                  child: Container(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.gold.withValues(alpha: 0.42),
                          blurRadius: 18,
                          spreadRadius: 0.5,
                        ),
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.45),
                          blurRadius: 12,
                          offset: const Offset(0, 6),
                        ),
                      ],
                    ),
                    child: ClipOval(
                      child: BackdropFilter(
                        filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
                        child: Container(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: const LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [
                                AppColors.goldBright,
                                AppColors.gold,
                                AppColors.goldDark,
                              ],
                            ),
                            border: Border.all(
                              color: AppColors.goldBright.withValues(alpha: 0.8),
                              width: 1.2,
                            ),
                          ),
                          child: const Icon(Icons.add_rounded, color: AppColors.onGold, size: 26),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),

          // Midnight Royal Navy Frosted Glassmorphism Floating Bottom Navigation Bar
          Positioned(
            left: 14,
            right: 14,
            bottom: 12,
            child: SafeArea(
              top: false,
              child: Container(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(24),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.52),
                      blurRadius: 24,
                      offset: const Offset(0, 8),
                    ),
                    BoxShadow(
                      color: AppColors.gold.withValues(alpha: 0.16),
                      blurRadius: 18,
                    ),
                  ],
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(24),
                  child: BackdropFilter(
                    filter: ImageFilter.blur(sigmaX: 22, sigmaY: 22),
                    child: Container(
                      height: 68,
                      padding: const EdgeInsets.symmetric(horizontal: 6),
                      decoration: BoxDecoration(
                        color: AppColors.navBar.withValues(alpha: 0.86),
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(
                          color: AppColors.gold.withValues(alpha: 0.55),
                          width: 1.1,
                        ),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceAround,
                        children: [
                          _buildNavItem(Icons.grid_view_outlined, Icons.grid_view_rounded, 'Home', 0),
                          _buildNavItem(Icons.bar_chart_outlined, Icons.bar_chart_rounded, 'Analysis', 1),
                          _buildCenterOrdersItem(),
                          _buildNavItem(Icons.view_carousel_outlined, Icons.view_carousel_rounded, 'Banners', 3),
                          _buildNavItem(Icons.chat_bubble_outline_rounded, Icons.chat_bubble_rounded, 'Feedback', 4),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCenterOrdersItem() {
    final isSelected = _selectedIndex == 2;
    return Expanded(
      child: InkWell(
        onTap: () => _onItemTapped(2),
        splashColor: Colors.transparent,
        highlightColor: Colors.transparent,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: isSelected
                    ? const LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [AppColors.goldBright, AppColors.gold, AppColors.goldDark],
                      )
                    : null,
                color: isSelected ? null : AppColors.surface,
                border: Border.all(
                  color: isSelected ? AppColors.goldBright : AppColors.gold.withValues(alpha: 0.65),
                  width: 1.2,
                ),
                boxShadow: isSelected
                    ? [
                        BoxShadow(
                          color: AppColors.gold.withValues(alpha: 0.45),
                          blurRadius: 12,
                        ),
                      ]
                    : null,
              ),
              child: Icon(
                isSelected ? Icons.shopping_bag_rounded : Icons.shopping_bag_outlined,
                color: isSelected ? AppColors.onGold : AppColors.gold,
                size: 20,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              'Orders',
              style: TextStyle(
                fontSize: 10.5,
                fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
                color: isSelected ? AppColors.goldBright : AppColors.goldMuted,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildNavItem(IconData icon, IconData activeIcon, String label, int index) {
    final isSelected = _selectedIndex == index;
    return Expanded(
      child: InkWell(
        onTap: () => _onItemTapped(index),
        splashColor: Colors.transparent,
        highlightColor: Colors.transparent,
        child: Container(
          height: double.infinity,
          decoration: isSelected
              ? BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      AppColors.gold.withValues(alpha: 0.22),
                      Colors.transparent,
                    ],
                  ),
                )
              : null,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                isSelected ? activeIcon : icon,
                size: 22,
                color: isSelected ? AppColors.goldBright : AppColors.goldMuted,
              ),
              const SizedBox(height: 3),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
                  color: isSelected ? AppColors.goldBright : AppColors.goldMuted,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
