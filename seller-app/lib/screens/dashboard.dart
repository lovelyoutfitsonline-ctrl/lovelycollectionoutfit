import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: AppBar(
        backgroundColor: AppColors.navyHeader,
        elevation: 0,
        title: const Text(AppTheme.brandName),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: AppColors.gold.withValues(alpha: 0.45)),
        ),
      ),
      body: const Center(
        child: Text(
          'Use the main partner tabs to manage your store.',
          style: TextStyle(color: AppColors.inkSecondary, fontSize: 14),
        ),
      ),
    );
  }
}
