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

  void _initSocket() {
    try {
      _socket = IO.io(
        ApiConfig.baseUrl,
        IO.OptionBuilder()
            .setTransports(['websocket', 'polling'])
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
        debugPrint('Seller App: Real-time Order Notification Received: $data');
        if (data != null) {
          Map<String, dynamic>? order;
          if (data is String) {
            try {
              order = Map<String, dynamic>.from(jsonDecode(data));
            } catch (e) {
              debugPrint('Error decoding JSON order data: $e');
            }
          } else if (data is Map) {
            order = Map<String, dynamic>.from(data);
          }

          if (order != null) {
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
            decoration: BoxDecoration(
              color: AppColors.ink,
              borderRadius: BorderRadius.circular(14),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.18),
                  blurRadius: 20,
                  offset: const Offset(0, 8),
                ),
              ],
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
                        color: Colors.white.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Icon(
                        Icons.shopping_bag_outlined,
                        color: Colors.white,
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
                                  color: Colors.white,
                                  fontWeight: FontWeight.w600,
                                  fontSize: 13,
                                ),
                              ),
                              Text(
                                'Just now',
                                style: TextStyle(
                                  color: Colors.white54,
                                  fontSize: 11,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Order #$orderId · $itemsCount item(s) · ₹$totalAmount',
                            style: const TextStyle(
                              color: Colors.white70,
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
                      color: Colors.white60,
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

          // Add Item (+) Frosted Glass Button — Right side, directly above Feedback logo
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
                          color: Colors.black.withValues(alpha: 0.14),
                          blurRadius: 16,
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
                            color: AppColors.ink.withValues(alpha: 0.88),
                            border: Border.all(
                              color: Colors.white.withValues(alpha: 0.35),
                              width: 1.2,
                            ),
                          ),
                          child: const Icon(Icons.add_rounded, color: Colors.white, size: 26),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),

          // Refined Frosted Glassmorphism Floating Bottom Navigation Bar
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
                      color: Colors.black.withValues(alpha: 0.07),
                      blurRadius: 20,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(24),
                  child: BackdropFilter(
                    filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
                    child: Container(
                      height: 66,
                      padding: const EdgeInsets.symmetric(horizontal: 6),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.80),
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(
                          color: AppColors.border.withValues(alpha: 0.9),
                          width: 1,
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
                color: isSelected
                    ? AppColors.ink
                    : AppColors.ink.withValues(alpha: 0.08),
                border: Border.all(
                  color: isSelected ? AppColors.ink : AppColors.border,
                  width: 1,
                ),
              ),
              child: Icon(
                isSelected ? Icons.shopping_bag_rounded : Icons.shopping_bag_outlined,
                color: isSelected ? Colors.white : AppColors.ink,
                size: 19,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              'Orders',
              style: TextStyle(
                fontSize: 10,
                fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                color: isSelected ? AppColors.ink : AppColors.inkMuted,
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
        child: Column(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              isSelected ? activeIcon : icon,
              size: 21,
              color: isSelected ? AppColors.ink : AppColors.inkMuted,
            ),
            const SizedBox(height: 3),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 10,
                fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                color: isSelected ? AppColors.ink : AppColors.inkMuted,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
