import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../services/catalog_cache_service.dart';
import '../services/seller_auth_service.dart';
import '../theme/app_theme.dart';
import 'main_screen.dart';
import 'seller_login_screen.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<double> _opacityAnimation;
  late Animation<double> _scaleAnimation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 650),
    );

    _opacityAnimation = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: Curves.easeOut,
      ),
    );

    _scaleAnimation = Tween<double>(begin: 0.94, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: Curves.easeOutCubic,
      ),
    );

    _controller.forward();
    _bootstrapAndNavigate();
  }

  Future<void> _bootstrapAndNavigate() async {
    // Load disk cache & auth immediately and prefetch live catalog during the 1.5s crest splash
    final authFuture = SellerAuthService.init();
    final diskFuture = CatalogCacheService.loadFromDisk();
    CatalogCacheService.refreshFromServer();

    final results = await Future.wait<dynamic>([
      authFuture,
      diskFuture,
      Future.delayed(const Duration(milliseconds: 1500)),
    ]);
    final isAuthenticated = results[0] == true;
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      PageRouteBuilder(
        transitionDuration: const Duration(milliseconds: 260),
        pageBuilder: (_, __, ___) =>
            isAuthenticated ? const MainScreen() : const SellerLoginScreen(),
        transitionsBuilder: (_, animation, __, child) =>
            FadeTransition(opacity: animation, child: child),
      ),
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvas,
      body: Container(
        width: double.infinity,
        height: double.infinity,
        decoration: const BoxDecoration(
          gradient: RadialGradient(
            center: Alignment(0, -0.06),
            radius: 1.05,
            colors: [
              Color(0xFF11264E),
              Color(0xFF0A1732),
              Color(0xFF050C1C),
            ],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: AnimatedBuilder(
                animation: _controller,
                builder: (context, child) {
                  return Opacity(
                    opacity: _opacityAnimation.value,
                    child: Transform.scale(
                      scale: _scaleAnimation.value,
                      child: child,
                    ),
                  );
                },
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // EST. 2026 Above Eagle Crest
                    Text(
                      'EST. 2026',
                      style: GoogleFonts.cinzel(
                        color: const Color(0xFFE4C780),
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 3.2,
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Winged Gold & Silver Eagle Crest with Subtle Radial Glow
                    Stack(
                      alignment: Alignment.center,
                      children: [
                        Container(
                          width: 190,
                          height: 92,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            boxShadow: [
                              BoxShadow(
                                color: AppColors.gold.withValues(alpha: 0.24),
                                blurRadius: 42,
                                spreadRadius: 8,
                              ),
                            ],
                          ),
                        ),
                        SizedBox(
                          width: 245,
                          height: 124,
                          child: Image.asset(
                            'assets/logo.png',
                            fit: BoxFit.contain,
                            errorBuilder: (context, error, stackTrace) {
                              return const Icon(
                                Icons.shopping_bag_outlined,
                                color: AppColors.gold,
                                size: 54,
                              );
                            },
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),

                    // Brushed Metallic Gold Serif Wordmark
                    ShaderMask(
                      blendMode: BlendMode.srcIn,
                      shaderCallback: (bounds) => const LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Color(0xFFFBF0C4),
                          Color(0xFFE7C675),
                          Color(0xFFB98E3E),
                        ],
                      ).createShader(bounds),
                      child: Text(
                        'LOVELY OUTFITS',
                        textAlign: TextAlign.center,
                        style: GoogleFonts.cinzel(
                          fontSize: 28,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 2.0,
                          height: 1.05,
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),

                    // Tagline
                    const Text(
                      'STYLE • COMFORT • CONFIDENCE',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Color(0xFFE2C682),
                        fontSize: 11,
                        fontWeight: FontWeight.w500,
                        letterSpacing: 2.4,
                      ),
                    ),
                    const SizedBox(height: 14),

                    // Ornate Metallic Gold Filigree Scroll Flourish
                    SizedBox(
                      width: 210,
                      height: 32,
                      child: CustomPaint(
                        painter: _GoldFiligreePainter(),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _GoldFiligreePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final cx = w / 2;

    final shader = const LinearGradient(
      colors: [
        Color(0xFFB88D3D),
        Color(0xFFF4DA92),
        Color(0xFFFFF2C4),
        Color(0xFFE4BE6A),
        Color(0xFFB08434),
      ],
    ).createShader(Rect.fromLTWH(0, 0, w, h));

    final linePaint = Paint()
      ..shader = shader
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2
      ..strokeCap = StrokeCap.round;

    final curlPaint = Paint()
      ..shader = shader
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.65
      ..strokeCap = StrokeCap.round;

    final fillPaint = Paint()
      ..shader = shader
      ..style = PaintingStyle.fill;

    // Outer horizontal accent lines
    canvas.drawLine(Offset(w * 0.04, h * 0.27), Offset(w * 0.37, h * 0.27), linePaint);
    canvas.drawLine(Offset(w * 0.63, h * 0.27), Offset(w * 0.96, h * 0.27), linePaint);

    // Symmetric scroll curves (left and right)
    for (final dir in [-1.0, 1.0]) {
      final scroll = Path()
        ..moveTo(cx + dir * (w * 0.02), h * 0.29)
        ..cubicTo(
          cx + dir * (w * 0.06),
          h * 0.08,
          cx + dir * (w * 0.12),
          h * 0.12,
          cx + dir * (w * 0.14),
          h * 0.34,
        )
        ..cubicTo(
          cx + dir * (w * 0.16),
          h * 0.56,
          cx + dir * (w * 0.11),
          h * 0.68,
          cx + dir * (w * 0.085),
          h * 0.52,
        );
      canvas.drawPath(scroll, curlPaint);

      final wing = Path()
        ..moveTo(cx + dir * (w * 0.145), h * 0.30)
        ..cubicTo(
          cx + dir * (w * 0.19),
          h * 0.30,
          cx + dir * (w * 0.22),
          h * 0.48,
          cx + dir * (w * 0.27),
          h * 0.45,
        );
      canvas.drawPath(wing, linePaint);

      final lowerCurl = Path()
        ..moveTo(cx + dir * (w * 0.025), h * 0.38)
        ..cubicTo(
          cx + dir * (w * 0.06),
          h * 0.56,
          cx + dir * (w * 0.08),
          h * 0.80,
          cx + dir * (w * 0.115),
          h * 0.72,
        );
      canvas.drawPath(lowerCurl, linePaint);
    }

    // Center diamond fleur-de-lis finial
    final topFinial = Path()
      ..moveTo(cx, h * 0.08)
      ..quadraticBezierTo(cx + 4.5, h * 0.28, cx, h * 0.48)
      ..quadraticBezierTo(cx - 4.5, h * 0.28, cx, h * 0.08)
      ..close();
    canvas.drawPath(topFinial, fillPaint);

    final bottomFinial = Path()
      ..moveTo(cx, h * 0.46)
      ..quadraticBezierTo(cx + 5.5, h * 0.68, cx, h * 0.94)
      ..quadraticBezierTo(cx - 5.5, h * 0.68, cx, h * 0.46)
      ..close();
    canvas.drawPath(bottomFinial, fillPaint);

    canvas.drawCircle(
      Offset(cx, h * 0.46),
      2.6,
      Paint()..color = const Color(0xFF0A1732),
    );
    canvas.drawCircle(Offset(cx, h * 0.46), 2.6, linePaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
