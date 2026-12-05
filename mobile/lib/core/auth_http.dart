import 'dart:convert';
import 'package:http/http.dart' as http;
import 'app_config.dart';
import 'offline_sync_engine.dart';

/// عميل HTTP موثق لتطبيق الجوال يقوم بتحديث التوكن المنتهي الصلاحية تلقائياً
class ManaraAuthHttp {
  static const Duration _timeout = Duration(seconds: 20);
  static Future<String?>? _inFlightRefresh;

  static int? _extractJwtExp(String token) {
    try {
      final parts = token.split('.');
      if (parts.length != 3) return null;
      final normalized = base64Url.normalize(parts[1]);
      final decoded = utf8.decode(base64Url.decode(normalized));
      final map = jsonDecode(decoded);
      if (map is Map && map['exp'] is num) {
        return (map['exp'] as num).toInt();
      }
    } catch (_) {
      // ignore malformed jwt
    }
    return null;
  }

  static bool isTokenExpiredOrSoon(String token, {int? expiresAt}) {
    if (token.isEmpty) return true;
    final exp = expiresAt ?? _extractJwtExp(token);
    if (exp == null) return false;
    final nowSec = DateTime.now().millisecondsSinceEpoch ~/ 1000;
    return nowSec >= (exp - 90);
  }

  /// يجلب التوكن الصالح حالياً أو يحدثه تلقائياً عبر /api/auth/refresh
  static Future<String?> getValidAccessToken({bool forceRefresh = false}) async {
    final session = OfflineSyncEngine.getSession();
    if (session == null) return null;

    final currentToken = (session['accessToken'] ?? '').toString();
    final refreshToken = (session['refreshToken'] ?? '').toString();
    final expiresAt = session['expiresAt'] is num ? (session['expiresAt'] as num).toInt() : null;

    final needsRefresh = forceRefresh || isTokenExpiredOrSoon(currentToken, expiresAt: expiresAt);
    if (!needsRefresh) {
      return currentToken;
    }

    if (refreshToken.isEmpty) {
      return currentToken;
    }

    // منع تعدد طلبات التحديث المتزامنة
    if (_inFlightRefresh != null) {
      return _inFlightRefresh!;
    }

    _inFlightRefresh = _performRefresh(session, refreshToken);
    try {
      return await _inFlightRefresh!;
    } finally {
      _inFlightRefresh = null;
    }
  }

  static Future<String?> _performRefresh(
    Map<String, dynamic> session,
    String refreshToken,
  ) async {
    try {
      final res = await http
          .post(
            Uri.parse('${AppConfig.apiBaseUrl}/api/auth/refresh'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'refreshToken': refreshToken}),
          )
          .timeout(const Duration(seconds: 15));

      if (res.statusCode == 200) {
        final data = jsonDecode(res.body) as Map<String, dynamic>;
        final newAccess = (data['accessToken'] ?? '').toString();
        final newRefresh = (data['refreshToken'] ?? refreshToken).toString();
        final newExp = data['expiresAt'] is num ? (data['expiresAt'] as num).toInt() : null;
        final user = (data['user'] as Map?)?.cast<String, dynamic>() ?? {};

        if (newAccess.isNotEmpty) {
          await OfflineSyncEngine.saveSession(
            accessToken: newAccess,
            refreshToken: newRefresh,
            expiresAt: newExp,
            userId: (user['id'] ?? session['userId'] ?? '').toString(),
            email: (user['email'] ?? session['email'] ?? '').toString(),
            role: (user['role'] ?? session['role'] ?? 'VIEWER').toString(),
            organizationId: (user['organizationId'] ?? session['organizationId'])?.toString(),
            fullName: (user['fullName'] ?? session['fullName'] ?? '').toString(),
            village: (user['village'] ?? session['village'] ?? '').toString(),
          );
          return newAccess;
        }
      }
    } catch (_) {
      // Fallback to existing token if offline
    }
    return (session['accessToken'] ?? '').toString();
  }

  static Future<http.Response> _sendWithAutoRefresh(
    Future<http.Response> Function(String token) requestFn,
  ) async {
    final token = await getValidAccessToken() ?? '';
    var res = await requestFn(token).timeout(_timeout);

    if (res.statusCode == 401) {
      final refreshed = await getValidAccessToken(forceRefresh: true);
      if (refreshed != null && refreshed.isNotEmpty && refreshed != token) {
        res = await requestFn(refreshed).timeout(_timeout);
      }
    }
    return res;
  }

  static Map<String, String> _headers(String token, {bool json = false}) => {
        'Authorization': 'Bearer $token',
        'Cache-Control': 'no-cache',
        if (json) 'Content-Type': 'application/json',
      };

  static Future<http.Response> get(String path) {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    return _sendWithAutoRefresh((t) => http.get(uri, headers: _headers(t)));
  }

  static Future<http.Response> post(String path, Map<String, dynamic> body) {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final encoded = jsonEncode(body);
    return _sendWithAutoRefresh(
      (t) => http.post(uri, headers: _headers(t, json: true), body: encoded),
    );
  }

  static Future<http.Response> patch(String path, Map<String, dynamic> body) {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final encoded = jsonEncode(body);
    return _sendWithAutoRefresh(
      (t) => http.patch(uri, headers: _headers(t, json: true), body: encoded),
    );
  }

  static Future<http.Response> delete(String path) {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    return _sendWithAutoRefresh((t) => http.delete(uri, headers: _headers(t)));
  }
}
