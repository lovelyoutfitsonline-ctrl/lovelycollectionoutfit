import 'package:flutter/material.dart';
import '../services/seller_auth_service.dart';
import '../theme/app_theme.dart';
import 'main_screen.dart';

class SellerLoginScreen extends StatefulWidget {
  final bool sessionExpired;

  const SellerLoginScreen({super.key, this.sessionExpired = false});

  @override
  State<SellerLoginScreen> createState() => _SellerLoginScreenState();
}

class _SellerLoginScreenState extends State<SellerLoginScreen> {
  final TextEditingController _adminKeyController = TextEditingController();
  bool _obscureKey = true;
  bool _isSubmitting = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    if (widget.sessionExpired) {
      _errorMessage = 'Your session expired. Please sign in again.';
    }
  }

  @override
  void dispose() {
    _adminKeyController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_isSubmitting) return;
    FocusScope.of(context).unfocus();

    setState(() {
      _isSubmitting = true;
      _errorMessage = null;
    });

    final result = await SellerAuthService.login(_adminKeyController.text);
    if (!mounted) return;

    if (result.ok) {
      _adminKeyController.clear();
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => const MainScreen()),
      );
      return;
    }

    setState(() {
      _isSubmitting = false;
      _errorMessage = result.error ?? 'Authentication failed.';
    });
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
            center: Alignment(0, -0.45),
            radius: 1.2,
            colors: [
              Color(0xFF15284E),
              AppColors.canvas,
              AppColors.navyDeep,
            ],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 400),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    SizedBox(
                      width: 96,
                      height: 80,
                      child: Image.asset(
                        'assets/logo.png',
                        fit: BoxFit.contain,
                        errorBuilder: (_, __, ___) => const Icon(
                          Icons.shield_outlined,
                          color: AppColors.gold,
                          size: 46,
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Text(
                      'EST. 2026',
                      style: TextStyle(
                        color: AppColors.goldMuted,
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 3.0,
                      ),
                    ),
                    const SizedBox(height: 5),
                    const Text(
                      AppTheme.brandName,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 24,
                        color: AppColors.gold,
                        letterSpacing: 0.7,
                      ),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'PARTNER STUDIO',
                      style: TextStyle(
                        color: AppColors.goldMuted,
                        fontSize: 10.5,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 2.6,
                      ),
                    ),
                    const SizedBox(height: 28),
                    Container(
                      padding: const EdgeInsets.all(22),
                      decoration: AppTheme.goldBannerDecoration(
                        radius: 18,
                        backgroundColor: AppColors.surface,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Row(
                            children: [
                              Icon(Icons.lock_outline_rounded, color: AppColors.gold, size: 19),
                              SizedBox(width: 8),
                              Text(
                                'Partner Sign In',
                                style: TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.goldBright,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Enter your store Admin Access Key to manage products, banners, and orders securely.',
                            style: TextStyle(
                              fontSize: 12.5,
                              color: AppColors.inkSecondary,
                              height: 1.4,
                            ),
                          ),
                          const SizedBox(height: 18),
                          TextField(
                            controller: _adminKeyController,
                            obscureText: _obscureKey,
                            enableSuggestions: false,
                            autocorrect: false,
                            textInputAction: TextInputAction.done,
                            onSubmitted: (_) => _submit(),
                            style: const TextStyle(color: AppColors.ink, fontSize: 14),
                            decoration: AppTheme.inputDecoration(
                              labelText: 'Admin Access Key',
                              hintText: 'Enter ADMIN_API_KEY',
                            ).copyWith(
                              suffixIcon: IconButton(
                                onPressed: () => setState(() => _obscureKey = !_obscureKey),
                                icon: Icon(
                                  _obscureKey
                                      ? Icons.visibility_outlined
                                      : Icons.visibility_off_outlined,
                                  color: AppColors.goldMuted,
                                  size: 20,
                                ),
                              ),
                            ),
                          ),
                          if (_errorMessage != null) ...[
                            const SizedBox(height: 14),
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                              decoration: BoxDecoration(
                                color: AppColors.dangerBg,
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: AppColors.dangerBorder),
                              ),
                              child: Row(
                                children: [
                                  const Icon(
                                    Icons.error_outline_rounded,
                                    color: AppColors.danger,
                                    size: 17,
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      _errorMessage!,
                                      style: const TextStyle(
                                        color: AppColors.danger,
                                        fontSize: 12,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                          const SizedBox(height: 20),
                          SizedBox(
                            width: double.infinity,
                            height: 48,
                            child: ElevatedButton(
                              onPressed: _isSubmitting ? null : _submit,
                              style: AppTheme.goldButtonStyle(),
                              child: _isSubmitting
                                  ? const SizedBox(
                                      width: 20,
                                      height: 20,
                                      child: CircularProgressIndicator(
                                        color: AppColors.onGold,
                                        strokeWidth: 2,
                                      ),
                                    )
                                  : const Text(
                                      'Sign In',
                                      style: TextStyle(
                                        fontWeight: FontWeight.w700,
                                        fontSize: 14.5,
                                      ),
                                    ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),
                    const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.verified_user_outlined, color: AppColors.goldMuted, size: 14),
                        SizedBox(width: 6),
                        Text(
                          'Encrypted session stored in device Keystore',
                          style: TextStyle(
                            color: AppColors.inkMuted,
                            fontSize: 11.5,
                          ),
                        ),
                      ],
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
