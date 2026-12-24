import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../api_config.dart';

class AppColors {
  static const Color canvas = Color(0xFF0A1326);
  static const Color navyDeep = Color(0xFF070E1D);
  static const Color navyHeader = Color(0xFF0B152B);
  static const Color navBar = Color(0xFF091224);
  static const Color surface = Color(0xFF111E38);
  static const Color surfaceSubtle = Color(0xFF162647);

  static const Color gold = Color(0xFFE3C070);
  static const Color goldBright = Color(0xFFF3D998);
  static const Color goldDark = Color(0xFFC59B43);
  static const Color goldMuted = Color(0xFFC8AD72);
  static const Color onGold = Color(0xFF0A1326);

  static const Color ink = Color(0xFFF6F2E9);
  static const Color inkSecondary = Color(0xFFC2CCE0);
  static const Color inkMuted = Color(0xFF8E9BB5);

  static const Color border = Color(0x6BD4AF63);
  static const Color borderSubtle = Color(0x38D4AF63);

  static const Color success = Color(0xFF4ADE80);
  static const Color successBg = Color(0xFF0D2B20);
  static const Color successBorder = Color(0xFF1E6A49);

  static const Color warning = Color(0xFFE3C070);
  static const Color warningBg = Color(0xFF282012);
  static const Color warningBorder = Color(0xFF8A6C2E);

  static const Color danger = Color(0xFFFB7185);
  static const Color dangerBg = Color(0xFF32131D);
  static const Color dangerBorder = Color(0xFF882A3F);
}

class AppTheme {
  static const String brandName = '𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒';
  static const String categoriesHeading = '𝑪𝑨𝑻𝑬𝑮𝑶𝑹𝑰𝑬𝑺';
  static const String newArrivalsHeading = '𝐍𝐄𝐖 𝐀𝐑𝐑𝐈𝐕𝐀𝐋𝐒';

  static BoxDecoration goldBannerDecoration({
    double radius = 16,
    Color backgroundColor = AppColors.surface,
  }) {
    return BoxDecoration(
      color: backgroundColor,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: AppColors.gold, width: 1.6),
      boxShadow: [
        BoxShadow(
          color: AppColors.gold.withValues(alpha: 0.45),
          blurRadius: 18,
          spreadRadius: 0.5,
        ),
        BoxShadow(
          color: AppColors.goldDark.withValues(alpha: 0.22),
          blurRadius: 34,
          spreadRadius: 1,
        ),
      ],
    );
  }

  static BoxDecoration goldCardDecoration({
    double radius = 14,
    Color backgroundColor = AppColors.surface,
    bool highlighted = false,
  }) {
    return BoxDecoration(
      color: backgroundColor,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(
        color: highlighted ? AppColors.gold : AppColors.border,
        width: highlighted ? 1.4 : 1.0,
      ),
      boxShadow: [
        BoxShadow(
          color: Colors.black.withValues(alpha: 0.35),
          blurRadius: 14,
          offset: const Offset(0, 6),
        ),
        if (highlighted)
          BoxShadow(
            color: AppColors.gold.withValues(alpha: 0.24),
            blurRadius: 16,
          ),
      ],
    );
  }

  static ButtonStyle goldButtonStyle({
    EdgeInsetsGeometry padding = const EdgeInsets.symmetric(vertical: 13, horizontal: 16),
    double radius = 10,
  }) {
    return ElevatedButton.styleFrom(
      backgroundColor: AppColors.gold,
      foregroundColor: AppColors.onGold,
      disabledBackgroundColor: AppColors.surfaceSubtle,
      disabledForegroundColor: AppColors.inkMuted,
      padding: padding,
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(radius)),
    );
  }

  static ThemeData light(BuildContext context) {
    final baseTextTheme = ThemeData.dark().textTheme;
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: AppColors.canvas,
      canvasColor: AppColors.surface,
      colorScheme: const ColorScheme.dark(
        primary: AppColors.gold,
        onPrimary: AppColors.onGold,
        secondary: AppColors.goldMuted,
        onSecondary: AppColors.onGold,
        surface: AppColors.surface,
        onSurface: AppColors.ink,
        error: AppColors.danger,
        onError: Colors.white,
        outline: AppColors.border,
      ),
      textTheme: GoogleFonts.plusJakartaSansTextTheme(baseTextTheme).apply(
        bodyColor: AppColors.ink,
        displayColor: AppColors.ink,
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: AppColors.navyHeader,
        foregroundColor: AppColors.gold,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: GoogleFonts.plusJakartaSans(
          fontSize: 17,
          fontWeight: FontWeight.w700,
          color: AppColors.gold,
          letterSpacing: 0.2,
        ),
        iconTheme: const IconThemeData(color: AppColors.gold, size: 22),
      ),
      dividerTheme: const DividerThemeData(
        color: AppColors.borderSubtle,
        thickness: 1,
        space: 1,
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: AppColors.surface,
        elevation: 0,
        titleTextStyle: GoogleFonts.plusJakartaSans(
          fontSize: 17,
          fontWeight: FontWeight.w700,
          color: AppColors.goldBright,
        ),
        contentTextStyle: GoogleFonts.plusJakartaSans(
          fontSize: 14,
          color: AppColors.inkSecondary,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: AppColors.border),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: AppColors.surface,
        contentTextStyle: GoogleFonts.plusJakartaSans(
          color: AppColors.goldBright,
          fontSize: 13,
          fontWeight: FontWeight.w600,
        ),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(10),
          side: const BorderSide(color: AppColors.border),
        ),
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(
        color: AppColors.gold,
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: AppColors.surface,
        textStyle: GoogleFonts.plusJakartaSans(color: AppColors.ink, fontSize: 13),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: const BorderSide(color: AppColors.border),
        ),
      ),
    );
  }

  static InputDecoration inputDecoration({
    String? hintText,
    String? labelText,
    EdgeInsetsGeometry contentPadding = const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
  }) {
    return InputDecoration(
      hintText: hintText,
      labelText: labelText,
      hintStyle: const TextStyle(color: AppColors.inkMuted, fontSize: 14, fontWeight: FontWeight.w400),
      labelStyle: const TextStyle(color: AppColors.goldMuted, fontSize: 13),
      filled: true,
      fillColor: AppColors.navyHeader,
      contentPadding: contentPadding,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.gold, width: 1.5),
      ),
    );
  }
}

String resolveMediaUrl(String? raw) {
  if (raw == null || raw.trim().isEmpty) return '';
  final trimmed = raw.trim();
  if (trimmed.startsWith('data:')) return trimmed;
  if (trimmed.startsWith('/api/')) return '${ApiConfig.baseUrl}$trimmed';
  if (trimmed.startsWith('/')) return '${ApiConfig.storefrontUrl}$trimmed';
  return trimmed
      .replaceAll('http://localhost:5000', ApiConfig.baseUrl)
      .replaceAll('http://127.0.0.1:5000', ApiConfig.baseUrl);
}
