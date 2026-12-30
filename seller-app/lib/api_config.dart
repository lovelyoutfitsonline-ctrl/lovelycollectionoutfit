import 'package:shared_preferences/shared_preferences.dart';

class ApiConfig {
  static const String defaultUrl = 'https://lovelycollectionoutfit.onrender.com';
  static const String storefrontUrl = 'https://lovelycollection-frontend.onrender.com';

  static String _baseUrl = defaultUrl;

  static String get baseUrl => _baseUrl;

  static Future<void> init() async {
    _baseUrl = defaultUrl;
    final prefs = await SharedPreferences.getInstance();
    // Clear any previously saved local/LAN IP so the app always auto-connects to the live HTTPS server
    if (prefs.containsKey('backend_base_url')) {
      await prefs.remove('backend_base_url');
    }
  }

  static Future<void> setBaseUrl(String url) async {
    String formattedUrl = url.trim();
    if (formattedUrl.endsWith('/')) {
      formattedUrl = formattedUrl.substring(0, formattedUrl.length - 1);
    }
    if (formattedUrl.isEmpty) {
      _baseUrl = defaultUrl;
      return;
    }
    if (!formattedUrl.startsWith('http://') && !formattedUrl.startsWith('https://')) {
      formattedUrl = 'https://$formattedUrl';
    }
    // Enforce HTTPS for all non-localhost URLs to prevent cleartext credential transmission
    final uri = Uri.tryParse(formattedUrl);
    final isLocalHost = uri != null &&
        (uri.host == 'localhost' || uri.host == '127.0.0.1' || uri.host == '10.0.2.2');
    if (uri != null && uri.scheme == 'http' && !isLocalHost) {
      formattedUrl = formattedUrl.replaceFirst('http://', 'https://');
    }
    _baseUrl = formattedUrl;
  }
}
