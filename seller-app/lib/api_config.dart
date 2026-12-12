import 'package:shared_preferences/shared_preferences.dart';

class ApiConfig {
  static const String defaultUrl = 'https://lovelycollectionoutfit.onrender.com';
  static const String storefrontUrl = 'https://lovelycollection-frontend.onrender.com';

  static String _baseUrl = defaultUrl;

  static String get baseUrl => _baseUrl;

  static Future<void> init() async {
    _baseUrl = defaultUrl;
    final prefs = await SharedPreferences.getInstance();
    // Clear any previously saved local/LAN IP so the app always auto-connects to the live server
    if (prefs.containsKey('backend_base_url')) {
      await prefs.remove('backend_base_url');
    }
  }

  static Future<void> setBaseUrl(String url) async {
    String formattedUrl = url.trim();
    if (formattedUrl.endsWith('/')) {
      formattedUrl = formattedUrl.substring(0, formattedUrl.length - 1);
    }
    if (formattedUrl.isNotEmpty &&
        !formattedUrl.startsWith('http://') &&
        !formattedUrl.startsWith('https://')) {
      formattedUrl = 'https://$formattedUrl';
    }
    _baseUrl = formattedUrl.isEmpty ? defaultUrl : formattedUrl;
  }
}
