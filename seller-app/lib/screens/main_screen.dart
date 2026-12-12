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
      // Connect to the Node.js API server Socket.IO gateway
      _socket = IO.io(ApiConfig.baseUrl, IO.OptionBuilder()
        .setTransports(['websocket', 'polling'])
        .enableAutoConnect()
        .enableReconnection()
        .build());

      _socket!.onConnect((_) {
        debugPrint('Seller App: Connected to order notification gateway.');
      });

      _socket!.onDisconnect((_) {
        debugPrint('Seller App: Disconnected from order notification gateway.');
      });

      // Listen for the real-time order events triggered by backend webhooks/checkouts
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
    final products = orderData['products'] as List<dynamic>? ?? orderData['items'] as List<dynamic>? ?? [];
    final itemsCount = products.length;

    late OverlayEntry overlayEntry;

    overlayEntry = OverlayEntry(
      builder: (context) => Positioned(
        top: MediaQuery.of(context).padding.top + 16,
        left: 16,
        right: 16,
        child: Material(
          color: Colors.transparent,
          child: Container(
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [
                  Color(0xFF0F172A), // Slate 900
                  Color(0xFF1E3A8A), // Deep Cobalt 900
                ],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(16),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF1E3A8A).withOpacity(0.35),
                  blurRadius: 16,
                  offset: const Offset(0, 6),
                ),
              ],
              border: Border.all(color: const Color(0xFF3B82F6).withOpacity(0.4), width: 1.5),
            ),
            child: InkWell(
              borderRadius: BorderRadius.circular(16),
              onTap: () {
                if (overlayEntry.mounted) {
                  overlayEntry.remove();
                }
                setState(() {
                  _selectedIndex = 2; // Switch dynamically to the Orders Screen Tab
                });
              },
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: const Color(0xFF3B82F6).withOpacity(0.2),
                        shape: BoxShape.circle,
                        border: Border.all(color: const Color(0xFF60A5FA), width: 1.5),
                      ),
                      child: const Icon(
                        Icons.shopping_bag_rounded,
                        color: Colors.white,
                        size: 24,
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                '🎉 NEW ORDER RECEIVED!',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 13,
                                  letterSpacing: 0.5,
                                ),
                              ),
                              Text(
                                'Just now',
                                style: TextStyle(
                                  color: Colors.grey,
                                  fontSize: 10,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Order #$orderId • $itemsCount item(s)',
                            style: const TextStyle(
                              color: Colors.white70,
                              fontWeight: FontWeight.w600,
                              fontSize: 14,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Total Amount: ₹$totalAmount',
                            style: const TextStyle(
                              color: Color(0xFF93C5FD), // Light blue text
                              fontWeight: FontWeight.w500,
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    const Icon(
                      Icons.arrow_forward_ios,
                      color: Colors.white70,
                      size: 14,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );

    // Inject the notification overlay onto the widget tree
    Overlay.of(context).insert(overlayEntry);

    // Auto-discard notification after 7 seconds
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
      backgroundColor: const Color(0xFFF8FAFC),
      body: Stack(
        children: [
          AnimatedSwitcher(
            duration: const Duration(milliseconds: 260),
            child: _buildCurrentScreen(),
          ),

          // Add Item (+) Glassmorphism Button — Right side, directly above Feedback logo
          if (_selectedIndex != 3)
            Positioned(
              right: 18,
              bottom: 94,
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
                  width: 54,
                  height: 54,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF2563EB).withValues(alpha: 0.35),
                        blurRadius: 18,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: ClipOval(
                    child: BackdropFilter(
                      filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
                      child: Container(
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          gradient: LinearGradient(
                            colors: [
                              const Color(0xFF3B82F6).withValues(alpha: 0.85),
                              const Color(0xFF1D4ED8).withValues(alpha: 0.9),
                            ],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                          border: Border.all(
                            color: Colors.white.withValues(alpha: 0.75),
                            width: 1.8,
                          ),
                        ),
                        child: const Icon(Icons.add, color: Colors.white, size: 28),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),

          // Glassmorphism Floating Bottom Navigation Bar
          Positioned(
            left: 12,
            right: 12,
            bottom: 12,
            child: SafeArea(
              top: false,
              child: Container(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(28),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF1E3A8A).withValues(alpha: 0.12),
                      blurRadius: 24,
                      offset: const Offset(0, 8),
                    ),
                  ],
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(28),
                  child: BackdropFilter(
                    filter: ImageFilter.blur(sigmaX: 22, sigmaY: 22),
                    child: Container(
                      height: 68,
                      padding: const EdgeInsets.symmetric(horizontal: 6),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.65),
                        borderRadius: BorderRadius.circular(28),
                        border: Border.all(
                          color: Colors.white.withValues(alpha: 0.85),
                          width: 1.5,
                        ),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceAround,
                        children: [
                          _buildNavItem(Icons.dashboard_outlined, Icons.dashboard_rounded, 'Home', 0),
                          _buildNavItem(Icons.analytics_outlined, Icons.analytics_rounded, 'Analysis', 1),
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
              duration: const Duration(milliseconds: 220),
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: LinearGradient(
                  colors: isSelected
                      ? [const Color(0xFF2563EB), const Color(0xFF1D4ED8)]
                      : [
                          const Color(0xFF3B82F6).withValues(alpha: 0.82),
                          const Color(0xFF2563EB).withValues(alpha: 0.88),
                        ],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                border: Border.all(
                  color: Colors.white.withValues(alpha: 0.9),
                  width: 2,
                ),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF2563EB).withValues(alpha: isSelected ? 0.42 : 0.25),
                    blurRadius: isSelected ? 14 : 10,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Icon(
                isSelected ? Icons.shopping_bag_rounded : Icons.shopping_bag_outlined,
                color: Colors.white,
                size: 21,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              'Orders',
              style: TextStyle(
                fontSize: 10,
                fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
                color: isSelected ? const Color(0xFF2563EB) : const Color(0xFF475569),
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
              size: 23,
              color: isSelected ? const Color(0xFF2563EB) : const Color(0xFF64748B),
            ),
            const SizedBox(height: 3),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 10,
                fontWeight: isSelected ? FontWeight.w800 : FontWeight.w500,
                color: isSelected ? const Color(0xFF2563EB) : const Color(0xFF64748B),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
