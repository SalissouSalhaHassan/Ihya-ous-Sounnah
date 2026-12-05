import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';
import 'core/app_config.dart';
import 'core/app_translations.dart';
import 'core/offline_sync_engine.dart';
import 'core/sync_client.dart';
import 'features/auth/login_screen.dart';
import 'features/bilan/bilan_2026_screen.dart';
import 'features/commissions/commissions_screen.dart';
import 'features/fatwa/fatwa_tab.dart';
import 'features/funerals/funeral_sheet.dart';
import 'features/mosques/mosques_tab.dart';
import 'features/nikah/nikah_tab.dart';
import 'features/quran/quran_tab.dart';
import 'features/security/security_tab.dart';
import 'features/shared/manara_widgets.dart';
import 'features/sync/sync_widgets.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await OfflineSyncEngine.init();
  runApp(const ManaraMobileApp());
}

class ManaraMobileApp extends StatefulWidget {
  const ManaraMobileApp({super.key});

  @override
  State<ManaraMobileApp> createState() => _ManaraMobileAppState();
}

class _ManaraMobileAppState extends State<ManaraMobileApp> {
  String _locale = 'ar';
  Map<String, dynamic>? _session;

  @override
  void initState() {
    super.initState();
    _session = OfflineSyncEngine.getSession();
  }

  void _changeLocale(String lang) => setState(() => _locale = lang);

  void _onAuthenticated() {
    setState(() => _session = OfflineSyncEngine.getSession());
  }

  Future<void> _onLogout() async {
    await OfflineSyncEngine.clearSession();
    setState(() => _session = null);
  }

  @override
  Widget build(BuildContext context) {
    final isRtl = _locale == 'ar';

    return Directionality(
      textDirection: isRtl ? TextDirection.rtl : TextDirection.ltr,
      child: MaterialApp(
        title: "Ihya'ous Sounnah",
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          brightness: Brightness.dark,
          scaffoldBackgroundColor: ManaraColors.bgDeep,
          colorScheme: ColorScheme.fromSeed(
            seedColor: ManaraColors.emerald,
            primary: ManaraColors.emerald,
            secondary: ManaraColors.sky,
            surface: ManaraColors.surface,
            brightness: Brightness.dark,
          ),
          navigationBarTheme: NavigationBarThemeData(
            backgroundColor: const Color(0xFF09101D),
            indicatorColor: ManaraColors.emerald.withValues(alpha: 0.22),
            labelTextStyle: WidgetStateProperty.resolveWith((states) {
              if (states.contains(WidgetState.selected)) {
                return const TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w800,
                  color: Colors.white,
                );
              }
              return const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w500,
                color: Color(0xFF94A3B8),
              );
            }),
          ),
          useMaterial3: true,
        ),
        home: _session == null
            ? LoginScreen(
                currentLocale: _locale,
                onLocaleChanged: _changeLocale,
                onLoginSuccess: _onAuthenticated,
              )
            : HomeScreen(
                currentLocale: _locale,
                onLocaleChanged: _changeLocale,
                session: _session!,
                onLogout: _onLogout,
              ),
      ),
    );
  }
}

class HomeScreen extends StatefulWidget {
  final String currentLocale;
  final ValueChanged<String> onLocaleChanged;
  final Map<String, dynamic> session;
  final Future<void> Function() onLogout;

  const HomeScreen({
    super.key,
    required this.currentLocale,
    required this.onLocaleChanged,
    required this.session,
    required this.onLogout,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  // 0: Home, 1: Mosques, 2: Quran, 3: Nikah, 4: Security, 5: Fatwa, 6: Sync
  int _currentIndex = 0;
  int _pendingCount = 0;
  bool _isSyncing = false;
  List<Map<String, dynamic>> _cachedMosques = [];
  String? _selectedMosqueId;

  final _studentController = TextEditingController();
  final _surahController = TextEditingController();
  final _groomController = TextEditingController();
  final _groomRepController = TextEditingController();
  final _brideController = TextEditingController();
  final _guardianController = TextEditingController();
  final _dowryController = TextEditingController(text: '150000');
  final _witness1Controller = TextEditingController();
  final _witness2Controller = TextEditingController();
  final _contractDateController = TextEditingController(
    text: DateTime.now().toIso8601String().split('T')[0],
  );
  final _imamNameController = TextEditingController();
  String _brideMaritalStatus = 'CELIBATAIRE';
  final _mosqueNameController = TextEditingController();
  final _mosqueCityController = TextEditingController();
  final _plateController = TextEditingController();
  final _deceasedNameController = TextEditingController();
  final _prayerTimeController = TextEditingController(text: 'بعد صلاة الظهر');
  final _questionController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _refreshLocalState();
    _syncSilentlyOnStartup();
  }

  Future<void> _syncSilentlyOnStartup() async {
    try {
      final deviceId = await OfflineSyncEngine.getOrCreateDeviceId();
      final client = ManaraSyncClient(
        serverBaseUrl: AppConfig.apiBaseUrl,
        deviceId: deviceId,
        staffId: _staffId,
        organizationId: (widget.session['organizationId'] ?? '').toString(),
        accessToken: (widget.session['accessToken'] ?? '').toString(),
      );
      await client.pushPendingAndPullDelta();
      if (mounted) _refreshLocalState();
    } catch (_) {
      // Offline at startup — keep local state safely
    }
  }

  /// Attempt immediate online sync after saving any record locally.
  /// If internet is connected, record is synced immediately (0 pending!).
  /// If offline, record stays safely queued in Hive outbox.
  Future<void> _autoSyncAfterRecord({Color onlineColor = ManaraColors.emerald}) async {
    try {
      final deviceId = await OfflineSyncEngine.getOrCreateDeviceId();
      final client = ManaraSyncClient(
        serverBaseUrl: AppConfig.apiBaseUrl,
        deviceId: deviceId,
        staffId: _staffId,
        organizationId: (widget.session['organizationId'] ?? '').toString(),
        accessToken: (widget.session['accessToken'] ?? '').toString(),
      );
      await client.pushPendingAndPullDelta();
      _refreshLocalState();
      _showNotification(_t('savedOnline'), color: onlineColor);
    } catch (e) {
      _refreshLocalState();
      if (e.toString().contains('UNAUTHORIZED')) {
        _showNotification(_t('sessionExpired'), color: const Color(0xFFDC2626));
        await widget.onLogout();
      } else {
        _showNotification(_t('savedOfflinePending'), color: const Color(0xFFD97706));
      }
    }
  }

  @override
  void dispose() {
    _studentController.dispose();
    _surahController.dispose();
    _groomController.dispose();
    _groomRepController.dispose();
    _brideController.dispose();
    _guardianController.dispose();
    _dowryController.dispose();
    _witness1Controller.dispose();
    _witness2Controller.dispose();
    _contractDateController.dispose();
    _imamNameController.dispose();
    _mosqueNameController.dispose();
    _mosqueCityController.dispose();
    _plateController.dispose();
    _deceasedNameController.dispose();
    _prayerTimeController.dispose();
    _questionController.dispose();
    super.dispose();
  }

  String get _staffId => (widget.session['userId'] ?? 'STAFF_MOBILE').toString();

  String _t(String key) => AppTranslations.get(key, widget.currentLocale);

  void _refreshLocalState() {
    final mosques = OfflineSyncEngine.getCachedMosques();
    setState(() {
      _pendingCount = OfflineSyncEngine.getPendingItems().length;
      _cachedMosques = mosques;
      if (_selectedMosqueId == null && mosques.isNotEmpty) {
        _selectedMosqueId = mosques.first['id']?.toString();
      }
    });
  }

  void _showNotification(String message, {Color color = ManaraColors.emerald}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        backgroundColor: color,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        content: Text(message, style: const TextStyle(fontWeight: FontWeight.bold)),
      ),
    );
  }

  Future<void> _triggerSync() async {
    setState(() => _isSyncing = true);
    try {
      final deviceId = await OfflineSyncEngine.getOrCreateDeviceId();
      final client = ManaraSyncClient(
        serverBaseUrl: AppConfig.apiBaseUrl,
        deviceId: deviceId,
        staffId: _staffId,
        organizationId: (widget.session['organizationId'] ?? '').toString(),
        accessToken: (widget.session['accessToken'] ?? '').toString(),
      );

      final result = await client.pushPendingAndPullDelta();
      _refreshLocalState();
      if (result['status'] == 'NOOP_PULLED') {
        _showNotification(
          '${_t('noPendingSync')} (${_t('cachedMosques')}: ${_cachedMosques.length})',
          color: const Color(0xFF334155),
        );
        return;
      }

      final processedCount = (result['processedIds'] as List?)?.length ?? 0;
      _showNotification('${_t('syncSuccess')} ($processedCount)');
    } catch (e) {
      _refreshLocalState();
      if (e.toString().contains('UNAUTHORIZED')) {
        _showNotification(_t('sessionExpired'), color: const Color(0xFFDC2626));
        await widget.onLogout();
      } else {
        _showNotification(_t('syncFailed'), color: const Color(0xFFD97706));
      }
    } finally {
      if (mounted) setState(() => _isSyncing = false);
    }
  }

  Future<void> _recordQuranProgress() async {
    if (_studentController.text.trim().isEmpty) return;
    await OfflineSyncEngine.recordFieldAction(
      entityType: 'QURAN_PROGRESS',
      entityId: const Uuid().v4(),
      action: SyncAction.insert,
      payload: {
        'studentName': _studentController.text.trim(),
        'surahName': _surahController.text.trim().isEmpty
            ? 'سورة البقرة'
            : _surahController.text.trim(),
        'score': 'EXCELLENT',
        'date': DateTime.now().toIso8601String(),
      },
      staffId: _staffId,
    );
    _studentController.clear();
    _refreshLocalState();
    await _autoSyncAfterRecord(onlineColor: const Color(0xFF0D9488));
  }

  Future<bool> _recordNikah() async {
    if (_groomController.text.trim().isEmpty || _brideController.text.trim().isEmpty) {
      return false;
    }

    final statusLabels = {
      'CELIBATAIRE': 'البكر / Célibataire',
      'DIVORCEE': 'الثيب / Divorcée',
      'VEUVE': 'أرملة / Veuve',
    };
    final notesParts = <String>[
      if (_groomRepController.text.trim().isNotEmpty)
        'وكيل الزوج: ${_groomRepController.text.trim()}',
      'حالة الزوجة: ${statusLabels[_brideMaritalStatus] ?? _brideMaritalStatus}',
    ];

    final payload = <String, dynamic>{
      'contractNumber':
          'NIKAH-MOB-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}',
      'groomFullName': _groomController.text.trim(),
      'brideFullName': _brideController.text.trim(),
      'guardianName': _guardianController.text.trim().isEmpty
          ? 'الوالد'
          : _guardianController.text.trim(),
      'witness1Name': _witness1Controller.text.trim().isEmpty
          ? 'الشاهد الأول'
          : _witness1Controller.text.trim(),
      'witness2Name': _witness2Controller.text.trim().isEmpty
          ? 'الشاهد الثاني'
          : _witness2Controller.text.trim(),
      'dowryAmount': double.tryParse(_dowryController.text.trim()) ?? 150000,
      'dowryStatus': 'PAID',
      'dowryNotes': notesParts.join(' | '),
      'contractDate': _contractDateController.text.trim().isEmpty
          ? DateTime.now().toIso8601String().split('T')[0]
          : _contractDateController.text.trim(),
    };
    if (_selectedMosqueId != null) {
      payload['mosqueId'] = _selectedMosqueId;
    }
    if (_imamNameController.text.trim().isNotEmpty) {
      payload['imamName'] = _imamNameController.text.trim();
    }

    // 1. Try direct online submission to /api/marriage first
    bool syncedOnline = false;
    final token = (widget.session['accessToken'] ?? '').toString();
    try {
      final res = await http
          .post(
            Uri.parse('${AppConfig.apiBaseUrl}/api/marriage'),
            headers: {
              'Authorization': 'Bearer $token',
              'Content-Type': 'application/json',
            },
            body: jsonEncode(payload),
          )
          .timeout(const Duration(seconds: 12));

      if (res.statusCode == 200 || res.statusCode == 201) {
        syncedOnline = true;
      } else if (res.statusCode == 401) {
        _showNotification(_t('sessionExpired'), color: const Color(0xFFDC2626));
        await widget.onLogout();
        return false;
      }
    } catch (_) {
      syncedOnline = false;
    }

    // 2. Only queue in local outbox if offline / unreachable
    if (!syncedOnline) {
      await OfflineSyncEngine.recordFieldAction(
        entityType: 'MARRIAGE',
        entityId: const Uuid().v4(),
        action: SyncAction.insert,
        payload: payload,
        staffId: _staffId,
      );
    }

    _groomController.clear();
    _groomRepController.clear();
    _brideController.clear();
    _guardianController.clear();
    _witness1Controller.clear();
    _witness2Controller.clear();
    _imamNameController.clear();
    setState(() => _brideMaritalStatus = 'CELIBATAIRE');
    _refreshLocalState();

    if (syncedOnline) {
      _showNotification(_t('savedOnline'), color: ManaraColors.emerald);
    } else {
      _showNotification(_t('savedOfflinePending'), color: const Color(0xFFD97706));
    }
    return true;
  }

  Future<void> _recordMosque() async {
    if (_mosqueNameController.text.trim().isEmpty) return;
    await OfflineSyncEngine.recordFieldAction(
      entityType: 'MOSQUE',
      entityId: const Uuid().v4(),
      action: SyncAction.insert,
      payload: {
        'name': _mosqueNameController.text.trim(),
        'city': _mosqueCityController.text.trim().isEmpty
            ? 'النيجر'
            : _mosqueCityController.text.trim(),
        'type': 'JUMA',
        'capacity': 150,
      },
      staffId: _staffId,
    );
    _mosqueNameController.clear();
    _mosqueCityController.clear();
    _refreshLocalState();
    await _autoSyncAfterRecord(onlineColor: ManaraColors.emerald);
  }

  Future<void> _recordSecurity() async {
    if (_plateController.text.trim().isEmpty) return;
    await OfflineSyncEngine.recordFieldAction(
      entityType: 'SECURITY_GATE',
      entityId: const Uuid().v4(),
      action: SyncAction.insert,
      payload: {
        'plateNumber': _plateController.text.trim(),
        'entryTime': DateTime.now().toIso8601String(),
        'status': 'PARKED',
      },
      staffId: _staffId,
    );
    _plateController.clear();
    _refreshLocalState();
    await _autoSyncAfterRecord(onlineColor: const Color(0xFF2563EB));
  }

  Future<void> _recordFuneral() async {
    if (_deceasedNameController.text.trim().isEmpty) return;
    await OfflineSyncEngine.recordFieldAction(
      entityType: 'FUNERAL',
      entityId: const Uuid().v4(),
      action: SyncAction.insert,
      payload: {
        'deceasedName': _deceasedNameController.text.trim(),
        'prayerTime': _prayerTimeController.text.trim(),
        'status': 'SCHEDULED',
      },
      staffId: _staffId,
    );
    _deceasedNameController.clear();
    _refreshLocalState();
    await _autoSyncAfterRecord(onlineColor: const Color(0xFF9333EA));
  }

  Future<void> _recordFatwa() async {
    if (_questionController.text.trim().isEmpty) return;
    await OfflineSyncEngine.recordFieldAction(
      entityType: 'FATWA_QUESTION',
      entityId: const Uuid().v4(),
      action: SyncAction.insert,
      payload: {
        'refCode':
            'FATWA-MOB-${DateTime.now().millisecondsSinceEpoch.toString().substring(8)}',
        'question': _questionController.text.trim(),
        'date': DateTime.now().toIso8601String().split('T')[0],
      },
      staffId: _staffId,
    );
    _questionController.clear();
    _refreshLocalState();
    await _autoSyncAfterRecord(onlineColor: const Color(0xFFD97706));
  }

  void _openBilan() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => Bilan2026Screen(
          locale: widget.currentLocale,
          session: widget.session,
        ),
      ),
    );
  }

  void _openCommissions() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => Commissions2026Screen(
          locale: widget.currentLocale,
          session: widget.session,
        ),
      ),
    );
  }

  Widget _buildSideDrawer() {
    final email = (widget.session['email'] ?? '').toString();
    final role = (widget.session['role'] ?? 'STAFF').toString().toUpperCase();

    return Drawer(
      backgroundColor: const Color(0xFF080F1E),
      child: SafeArea(
        child: Column(
          children: [
            // Sidebar Brand Header
            Container(
              padding: const EdgeInsets.fromLTRB(18, 16, 18, 16),
              decoration: BoxDecoration(
                border: Border(
                  bottom: BorderSide(color: Colors.white.withValues(alpha: 0.07)),
                ),
              ),
              child: Row(
                children: [
                  Container(
                    width: 42,
                    height: 42,
                    padding: const EdgeInsets.all(3),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(12),
                      boxShadow: [
                        BoxShadow(
                          color: ManaraColors.emerald.withValues(alpha: 0.35),
                          blurRadius: 12,
                        ),
                      ],
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(9),
                      child: Image.asset('assets/images/logo.jpg', fit: BoxFit.contain),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          "Ihya'ous Sounnah",
                          style: TextStyle(
                            fontWeight: FontWeight.w900,
                            fontSize: 16,
                            color: Colors.white,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: ManaraColors.emerald.withValues(alpha: 0.16),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: ManaraColors.emerald.withValues(alpha: 0.35),
                            ),
                          ),
                          child: const Text(
                            'ERP Awqaf',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: ManaraColors.emeraldBright,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            // Scrollable Sidebar Items
            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                children: [
                  _drawerSectionLabel(_t('drawerMainSection')),
                  _drawerItem(
                    icon: Icons.space_dashboard_rounded,
                    label: _t('navHome'),
                    color: ManaraColors.emeraldBright,
                    active: _currentIndex == 0,
                    onTap: () {
                      Navigator.pop(context);
                      setState(() => _currentIndex = 0);
                    },
                  ),
                  _drawerItem(
                    icon: Icons.mosque_rounded,
                    label: _t('navMosques'),
                    color: const Color(0xFF34D399),
                    active: _currentIndex == 1,
                    onTap: () {
                      Navigator.pop(context);
                      setState(() => _currentIndex = 1);
                    },
                  ),
                  _drawerItem(
                    icon: Icons.menu_book_rounded,
                    label: _t('navQuran'),
                    color: const Color(0xFF2DD4BF),
                    active: _currentIndex == 2,
                    onTap: () {
                      Navigator.pop(context);
                      setState(() => _currentIndex = 2);
                    },
                  ),
                  _drawerItem(
                    icon: Icons.favorite_rounded,
                    label: _t('navNikah'),
                    color: const Color(0xFFFB7185),
                    active: _currentIndex == 3,
                    onTap: () {
                      Navigator.pop(context);
                      setState(() => _currentIndex = 3);
                    },
                  ),
                  // Dedicated Sync Item moved into Side Drawer
                  _drawerItem(
                    icon: Icons.sync_rounded,
                    label: _t('navSync'),
                    color: _pendingCount > 0 ? const Color(0xFFFBBF24) : ManaraColors.sky,
                    active: _currentIndex == 6,
                    badge: '$_pendingCount',
                    onTap: () {
                      Navigator.pop(context);
                      setState(() => _currentIndex = 6);
                    },
                  ),

                  const SizedBox(height: 14),
                  _drawerSectionLabel(_t('drawerModulesSection')),
                  _drawerItem(
                    icon: Icons.assignment_rounded,
                    label: _t('bilanTitle'),
                    color: ManaraColors.emerald,
                    active: false,
                    onTap: () {
                      Navigator.pop(context);
                      _openBilan();
                    },
                  ),
                  _drawerItem(
                    icon: Icons.groups_rounded,
                    label: _t('commissionsTitle'),
                    color: ManaraColors.sky,
                    active: false,
                    onTap: () {
                      Navigator.pop(context);
                      _openCommissions();
                    },
                  ),
                  _drawerItem(
                    icon: Icons.shield_rounded,
                    label: _t('navSecurity'),
                    color: const Color(0xFF60A5FA),
                    active: _currentIndex == 4,
                    onTap: () {
                      Navigator.pop(context);
                      setState(() => _currentIndex = 4);
                    },
                  ),
                  _drawerItem(
                    icon: Icons.notifications_active_rounded,
                    label: _t('navFunerals'),
                    color: const Color(0xFFC084FC),
                    active: false,
                    onTap: () {
                      Navigator.pop(context);
                      showFuneralQuickDialog(
                        context: context,
                        locale: widget.currentLocale,
                        deceasedNameController: _deceasedNameController,
                        prayerTimeController: _prayerTimeController,
                        onSubmit: _recordFuneral,
                      );
                    },
                  ),
                  _drawerItem(
                    icon: Icons.auto_stories_rounded,
                    label: _t('navFatwa'),
                    color: const Color(0xFFFBBF24),
                    active: _currentIndex == 5,
                    onTap: () {
                      Navigator.pop(context);
                      setState(() => _currentIndex = 5);
                    },
                  ),
                ],
              ),
            ),

            // Sidebar User Footer & Logout
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFF0D1729),
                border: Border(
                  top: BorderSide(color: Colors.white.withValues(alpha: 0.07)),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (email.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            email,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                              fontSize: 12.5,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            role,
                            style: const TextStyle(
                              color: ManaraColors.emeraldBright,
                              fontWeight: FontWeight.w800,
                              fontSize: 11,
                            ),
                          ),
                        ],
                      ),
                    ),
                  OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: const Color(0xFFFDA4AF),
                      side: BorderSide(color: const Color(0xFFF43F5E).withValues(alpha: 0.35)),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    onPressed: widget.onLogout,
                    icon: const Icon(Icons.logout_rounded, size: 17),
                    label: Text(
                      _t('logout'),
                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _drawerSectionLabel(String text) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(10, 4, 10, 8),
      child: Text(
        text,
        style: const TextStyle(
          fontSize: 10.5,
          fontWeight: FontWeight.w800,
          color: Color(0xFF64748B),
          letterSpacing: 0.8,
        ),
      ),
    );
  }

  Widget _drawerItem({
    required IconData icon,
    required String label,
    required Color color,
    required bool active,
    required VoidCallback onTap,
    String? badge,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
            decoration: BoxDecoration(
              color: active ? color.withValues(alpha: 0.14) : Colors.transparent,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: active ? color.withValues(alpha: 0.35) : Colors.transparent,
              ),
            ),
            child: Row(
              children: [
                Icon(icon, size: 20, color: active ? color : color.withValues(alpha: 0.85)),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: active ? Colors.white : const Color(0xFFCBD5E1),
                      fontWeight: active ? FontWeight.w800 : FontWeight.w600,
                      fontSize: 13.5,
                    ),
                  ),
                ),
                if (badge != null)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(
                      color: color.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      badge,
                      style: TextStyle(
                        color: color,
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildHeroWelcomeCard() {
    final fullName = (widget.session['fullName'] ?? '').toString().trim();
    final email = (widget.session['email'] ?? '').toString().trim();
    final displayUser = fullName.isNotEmpty
        ? fullName
        : (email.isNotEmpty ? email.split('@').first : "Ihya'ous Sounnah");
    final role = (widget.session['role'] ?? 'STAFF').toString().toUpperCase();
    final isAdmin = role == 'ADMIN';

    return ClipRRect(
      borderRadius: BorderRadius.circular(26),
      child: Stack(
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color(0xFF065F46),
                  Color(0xFF0F3443),
                  Color(0xFF0D172A),
                ],
                stops: [0.0, 0.55, 1.0],
              ),
              borderRadius: BorderRadius.circular(26),
              border: Border.all(
                color: ManaraColors.emeraldBright.withValues(alpha: 0.30),
                width: 1.2,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: isAdmin
                            ? ManaraColors.gold.withValues(alpha: 0.20)
                            : ManaraColors.emeraldBright.withValues(alpha: 0.18),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: isAdmin
                              ? ManaraColors.gold.withValues(alpha: 0.5)
                              : ManaraColors.emeraldBright.withValues(alpha: 0.45),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            isAdmin ? Icons.workspace_premium_rounded : Icons.verified_rounded,
                            size: 14,
                            color: isAdmin ? const Color(0xFFFBBF24) : ManaraColors.emeraldBright,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            role,
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                              color: isAdmin
                                  ? const Color(0xFFFDE68A)
                                  : const Color(0xFFA7F3D0),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Spacer(),
                    _buildQuickLangSwitcher(),
                  ],
                ),
                const SizedBox(height: 14),
                Text(
                  _t('welcomeBack'),
                  style: const TextStyle(
                    color: Color(0xFFA7F3D0),
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  displayUser,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 21,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 0.2,
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    _heroStatPill(
                      icon: Icons.mosque_rounded,
                      value: '${_cachedMosques.length}',
                      label: _t('navMosques'),
                      accent: ManaraColors.emeraldBright,
                      onTap: () => setState(() => _currentIndex = 1),
                    ),
                    const SizedBox(width: 10),
                    _heroStatPill(
                      icon: Icons.sync_rounded,
                      value: '$_pendingCount',
                      label: _t('navSync'),
                      accent: _pendingCount > 0 ? const Color(0xFFFBBF24) : ManaraColors.sky,
                      onTap: () => setState(() => _currentIndex = 6),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Positioned(
            top: -30,
            right: -25,
            child: IgnorePointer(
              child: Container(
                width: 110,
                height: 110,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: ManaraColors.emeraldBright.withValues(alpha: 0.10),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildQuickLangSwitcher() {
    const langs = [
      {'code': 'ar', 'label': 'AR'},
      {'code': 'fr', 'label': 'FR'},
      {'code': 'ha', 'label': 'HA'},
    ];
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.28),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Colors.white.withValues(alpha: 0.12)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: langs.map((l) {
          final code = l['code']!;
          final active = widget.currentLocale == code;
          return GestureDetector(
            onTap: () => widget.onLocaleChanged(code),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 180),
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
              decoration: BoxDecoration(
                color: active ? ManaraColors.emerald : Colors.transparent,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Text(
                l['label']!,
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w800,
                  color: active ? Colors.black : Colors.white70,
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _heroStatPill({
    required IconData icon,
    required String value,
    required String label,
    required Color accent,
    required VoidCallback onTap,
  }) {
    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
            color: Colors.black.withValues(alpha: 0.25),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.white.withValues(alpha: 0.10)),
          ),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(7),
                decoration: BoxDecoration(
                  color: accent.withValues(alpha: 0.18),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, size: 17, color: accent),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      value,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w900,
                        fontSize: 15,
                      ),
                    ),
                    Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Color(0xFFCBD5E1),
                        fontSize: 10.5,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSectionHeader(String title, IconData icon, Color accent) {
    return Row(
      children: [
        Container(
          width: 4,
          height: 18,
          decoration: BoxDecoration(
            color: accent,
            borderRadius: BorderRadius.circular(4),
          ),
        ),
        const SizedBox(width: 8),
        Icon(icon, size: 17, color: accent),
        const SizedBox(width: 6),
        Expanded(
          child: Text(
            title,
            style: const TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 15,
              color: Colors.white,
              letterSpacing: 0.2,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildHomeDashboardView() {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _buildHeroWelcomeCard(),
          const SizedBox(height: 22),
          _buildSectionHeader(
            _t('governanceSection'),
            Icons.auto_graph_rounded,
            ManaraColors.emeraldBright,
          ),
          const SizedBox(height: 12),
          ManaraFeaturedCard(
            title: _t('bilanTitle'),
            subtitle: _t('subBilan'),
            icon: Icons.assignment_rounded,
            accentColor: const Color(0xFF10B981),
            secondaryColor: const Color(0xFF14B8A6),
            onTap: _openBilan,
          ),
          const SizedBox(height: 10),
          ManaraFeaturedCard(
            title: _t('commissionsTitle'),
            subtitle: _t('subCommissions'),
            icon: Icons.groups_rounded,
            accentColor: const Color(0xFF38BDF8),
            secondaryColor: const Color(0xFF818CF8),
            onTap: _openCommissions,
          ),
          const SizedBox(height: 24),
          _buildSectionHeader(
            _t('fieldSectors'),
            Icons.grid_view_rounded,
            ManaraColors.sky,
          ),
          const SizedBox(height: 12),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            crossAxisSpacing: 12,
            mainAxisSpacing: 12,
            childAspectRatio: 1.22,
            children: [
              ManaraNavCard(
                title: _t('mosquesTitle'),
                subtitle: _t('subMosques'),
                icon: Icons.mosque_rounded,
                color: const Color(0xFF34D399),
                onTap: () => setState(() => _currentIndex = 1),
              ),
              ManaraNavCard(
                title: _t('quranTitle'),
                subtitle: _t('subQuran'),
                icon: Icons.menu_book_rounded,
                color: const Color(0xFF2DD4BF),
                onTap: () => setState(() => _currentIndex = 2),
              ),
              ManaraNavCard(
                title: _t('nikahTitle'),
                subtitle: _t('subNikah'),
                icon: Icons.favorite_rounded,
                color: const Color(0xFFFB7185),
                onTap: () => setState(() => _currentIndex = 3),
              ),
              ManaraNavCard(
                title: _t('securityTitle'),
                subtitle: _t('subSecurity'),
                icon: Icons.shield_rounded,
                color: const Color(0xFF38BDF8),
                onTap: () => setState(() => _currentIndex = 4),
              ),
              ManaraNavCard(
                title: _t('funeralsTitle'),
                subtitle: _t('subFunerals'),
                icon: Icons.notifications_active_rounded,
                color: const Color(0xFFC084FC),
                onTap: () => showFuneralQuickDialog(
                  context: context,
                  locale: widget.currentLocale,
                  deceasedNameController: _deceasedNameController,
                  prayerTimeController: _prayerTimeController,
                  onSubmit: _recordFuneral,
                ),
              ),
              ManaraNavCard(
                title: _t('fatwaTitle'),
                subtitle: _t('subFatwa'),
                icon: Icons.school_rounded,
                color: const Color(0xFFFBBF24),
                onTap: () => setState(() => _currentIndex = 5),
              ),
            ],
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    const emptyBanner = SizedBox.shrink();
    return Scaffold(
      drawer: _buildSideDrawer(),
      appBar: AppBar(
        backgroundColor: const Color(0xFF09101D),
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(
            height: 1,
            color: Colors.white.withValues(alpha: 0.06),
          ),
        ),
        title: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              padding: const EdgeInsets.all(2.5),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(10),
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(7),
                child: Image.asset('assets/images/logo.jpg', fit: BoxFit.contain),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    "Ihya'ous Sounnah",
                    style: TextStyle(
                      fontWeight: FontWeight.w900,
                      fontSize: 16,
                      color: Colors.white,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                  Text(
                    _t('tagline'),
                    style: const TextStyle(fontSize: 10.5, color: Color(0xFF94A3B8)),
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: _t('navSync'),
            icon: Stack(
              clipBehavior: Clip.none,
              children: [
                const Icon(Icons.sync_rounded, color: ManaraColors.emeraldBright, size: 22),
                if (_pendingCount > 0)
                  Positioned(
                    top: -3,
                    right: -4,
                    child: Container(
                      width: 9,
                      height: 9,
                      decoration: const BoxDecoration(
                        color: Color(0xFFFBBF24),
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
              ],
            ),
            onPressed: () => setState(() => _currentIndex = 6),
          ),
        ],
      ),
      // Bottom Navigation Bar with ONLY 3 primary destinations
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          border: Border(
            top: BorderSide(color: Colors.white.withValues(alpha: 0.07)),
          ),
        ),
        child: NavigationBar(
          height: 66,
          selectedIndex: _currentIndex < 3 ? _currentIndex : 0,
          onDestinationSelected: (index) => setState(() => _currentIndex = index),
          destinations: [
            NavigationDestination(
              icon: const Icon(Icons.space_dashboard_outlined),
              selectedIcon: const Icon(
                Icons.space_dashboard_rounded,
                color: ManaraColors.emeraldBright,
              ),
              label: _t('navHome'),
            ),
            NavigationDestination(
              icon: const Icon(Icons.mosque_outlined),
              selectedIcon: const Icon(Icons.mosque_rounded, color: Color(0xFF34D399)),
              label: _t('navMosques'),
            ),
            NavigationDestination(
              icon: const Icon(Icons.menu_book_outlined),
              selectedIcon: const Icon(Icons.menu_book_rounded, color: Color(0xFF2DD4BF)),
              label: _t('navQuran'),
            ),
          ],
        ),
      ),
      body: IndexedStack(
        index: _currentIndex,
        children: [
          _buildHomeDashboardView(),
          MosquesTab(
            locale: widget.currentLocale,
            session: widget.session,
            syncBanner: emptyBanner,
            mosqueNameController: _mosqueNameController,
            mosqueCityController: _mosqueCityController,
            cachedMosques: _cachedMosques,
            onSave: _recordMosque,
            onMosquesUpdated: _refreshLocalState,
          ),
          QuranTab(
            locale: widget.currentLocale,
            session: widget.session,
            syncBanner: emptyBanner,
            studentController: _studentController,
            surahController: _surahController,
            onSave: _recordQuranProgress,
          ),
          NikahTab(
            locale: widget.currentLocale,
            session: widget.session,
            syncBanner: emptyBanner,
            groomController: _groomController,
            groomRepController: _groomRepController,
            brideController: _brideController,
            guardianController: _guardianController,
            dowryController: _dowryController,
            witness1Controller: _witness1Controller,
            witness2Controller: _witness2Controller,
            contractDateController: _contractDateController,
            imamNameController: _imamNameController,
            brideMaritalStatus: _brideMaritalStatus,
            onMaritalStatusChanged: (val) => setState(() => _brideMaritalStatus = val),
            cachedMosques: _cachedMosques,
            selectedMosqueId: _selectedMosqueId,
            onMosqueChanged: (val) => setState(() => _selectedMosqueId = val),
            onSave: _recordNikah,
          ),
          SecurityTab(
            locale: widget.currentLocale,
            session: widget.session,
            syncBanner: emptyBanner,
            plateController: _plateController,
            onSave: _recordSecurity,
          ),
          FatwaTab(
            locale: widget.currentLocale,
            syncBanner: emptyBanner,
            questionController: _questionController,
            onSave: _recordFatwa,
          ),
          SyncScreenTab(
            locale: widget.currentLocale,
            pendingCount: _pendingCount,
            cachedMosquesCount: _cachedMosques.length,
            isSyncing: _isSyncing,
            onSync: _triggerSync,
          ),
        ],
      ),
    );
  }
}
