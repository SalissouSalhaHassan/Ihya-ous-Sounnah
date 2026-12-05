import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:http/http.dart' as http;
import '../../core/app_config.dart';
import '../../core/app_translations.dart';
import '../../core/offline_sync_engine.dart';
import '../shared/manara_widgets.dart';

class Bilan2026Screen extends StatefulWidget {
  final String locale;
  final Map<String, dynamic> session;

  const Bilan2026Screen({
    super.key,
    required this.locale,
    required this.session,
  });

  @override
  State<Bilan2026Screen> createState() => _Bilan2026ScreenState();
}

class _Bilan2026ScreenState extends State<Bilan2026Screen> {
  static const String _cacheKey = 'bilan_fiches_2026';

  bool _loading = true;
  bool _submitting = false;
  bool _isOffline = false;
  String _mode = 'display'; // 'display' | 'form'
  String _searchQuery = '';

  bool _isAdmin = false;
  String? _userVillage;
  List<Map<String, dynamic>> _fiches = [];
  String? _editingId;

  // Form controllers
  final _sectionCtrl = TextEditingController();
  final _faitACtrl = TextEditingController(text: 'Maradi');
  final _reunions2025Ctrl = TextEditingController(text: '0');
  final _reunions2026Ctrl = TextEditingController(text: '0');
  final _preachers2025Ctrl = TextEditingController(text: '0');
  final _preachers2026Ctrl = TextEditingController(text: '0');
  final _mosques2025Ctrl = TextEditingController(text: '0');
  final _mosques2026Ctrl = TextEditingController(text: '0');
  final _students2025Ctrl = TextEditingController(text: '0');
  final _students2026Ctrl = TextEditingController(text: '0');
  final _finInterneCtrl = TextEditingController(text: '0');
  final _finExterneCtrl = TextEditingController(text: '0');
  final _depensesACtrl = TextEditingController(text: '0');
  final _depensesBCtrl = TextEditingController(text: '0');
  final _pointsFortsCtrl = TextEditingController();
  final _pointsAmeliorerCtrl = TextEditingController();

  String _t(String key) => AppTranslations.get(key, widget.locale);

  @override
  void initState() {
    super.initState();
    _isAdmin = (widget.session['role']?.toString().toUpperCase() ?? '') == 'ADMIN';
    _loadBilan();
  }

  @override
  void dispose() {
    _sectionCtrl.dispose();
    _faitACtrl.dispose();
    _reunions2025Ctrl.dispose();
    _reunions2026Ctrl.dispose();
    _preachers2025Ctrl.dispose();
    _preachers2026Ctrl.dispose();
    _mosques2025Ctrl.dispose();
    _mosques2026Ctrl.dispose();
    _students2025Ctrl.dispose();
    _students2026Ctrl.dispose();
    _finInterneCtrl.dispose();
    _finExterneCtrl.dispose();
    _depensesACtrl.dispose();
    _depensesBCtrl.dispose();
    _pointsFortsCtrl.dispose();
    _pointsAmeliorerCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadBilan() async {
    setState(() => _loading = true);
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);
    final token = widget.session['accessToken']?.toString() ?? '';

    try {
      final res = await http
          .get(
            Uri.parse('${AppConfig.apiBaseUrl}/api/bilan-2026'),
            headers: {
              'Authorization': 'Bearer $token',
              'Content-Type': 'application/json',
            },
          )
          .timeout(const Duration(seconds: 10));

      if (res.statusCode == 200) {
        final data = jsonDecode(res.body) as Map<String, dynamic>;
        final rawFiches = (data['fiches'] as List?) ?? [];
        final parsed = rawFiches
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();

        await box.put(_cacheKey, parsed);

        if (!mounted) return;
        setState(() {
          _isAdmin = data['isAdmin'] == true;
          _userVillage = data['village']?.toString();
          _fiches = parsed;
          _isOffline = false;
          _loading = false;
          if (!_isAdmin && _userVillage != null && _userVillage!.isNotEmpty) {
            _sectionCtrl.text = _userVillage!;
          }
        });
        return;
      }
    } catch (_) {
      // Fallback to Hive cache below
    }

    final cached = (box.get(_cacheKey) as List?) ?? [];
    final parsedCached = cached
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();

    if (!mounted) return;
    setState(() {
      _fiches = parsedCached;
      _isOffline = true;
      _loading = false;
      if (!_isAdmin && _userVillage != null && _userVillage!.isNotEmpty) {
        _sectionCtrl.text = _userVillage!;
      }
    });
  }

  int _toInt(String val) => int.tryParse(val.trim()) ?? 0;

  void _resetForm() {
    setState(() {
      _editingId = null;
      _sectionCtrl.text = (!_isAdmin && _userVillage != null) ? _userVillage! : '';
      _faitACtrl.text = 'Maradi';
      _reunions2025Ctrl.text = '0';
      _reunions2026Ctrl.text = '0';
      _preachers2025Ctrl.text = '0';
      _preachers2026Ctrl.text = '0';
      _mosques2025Ctrl.text = '0';
      _mosques2026Ctrl.text = '0';
      _students2025Ctrl.text = '0';
      _students2026Ctrl.text = '0';
      _finInterneCtrl.text = '0';
      _finExterneCtrl.text = '0';
      _depensesACtrl.text = '0';
      _depensesBCtrl.text = '0';
      _pointsFortsCtrl.clear();
      _pointsAmeliorerCtrl.clear();
    });
  }

  void _editFiche(Map<String, dynamic> f) {
    final reunions = (f['reunions'] as Map?) ?? {};
    final preachers = (f['preachers'] as Map?) ?? {};
    final mosques = (f['mosquesSitu'] as Map?) ?? {};
    final makarantas = (f['makarantas'] as Map?) ?? {};
    final finInt = (f['finInterne'] as Map?) ?? {};
    final finExt = (f['finExterne'] as Map?) ?? {};
    final depA = (f['depensesA'] as Map?) ?? {};
    final depB = (f['depensesB'] as Map?) ?? {};

    setState(() {
      _editingId = f['id']?.toString();
      _sectionCtrl.text = f['sectionName']?.toString() ?? '';
      _faitACtrl.text = f['faitA']?.toString() ?? 'Maradi';
      _reunions2025Ctrl.text = (reunions['y2025'] ?? 0).toString();
      _reunions2026Ctrl.text = (reunions['y2026'] ?? 0).toString();
      _preachers2025Ctrl.text = (preachers['y2025'] ?? 0).toString();
      _preachers2026Ctrl.text = (preachers['y2026'] ?? 0).toString();
      _mosques2025Ctrl.text = (mosques['total2025'] ?? mosques['y2025'] ?? 0).toString();
      _mosques2026Ctrl.text = (mosques['total2026'] ?? mosques['y2026'] ?? 0).toString();
      _students2025Ctrl.text = (makarantas['students2025'] ?? makarantas['y2025'] ?? 0).toString();
      _students2026Ctrl.text = (makarantas['students2026'] ?? makarantas['y2026'] ?? 0).toString();
      _finInterneCtrl.text = (finInt['total2026'] ?? finInt['amount'] ?? 0).toString();
      _finExterneCtrl.text = (finExt['total2026'] ?? finExt['amount'] ?? 0).toString();
      _depensesACtrl.text = (depA['total2026'] ?? depA['amount'] ?? 0).toString();
      _depensesBCtrl.text = (depB['total2026'] ?? depB['amount'] ?? 0).toString();
      _pointsFortsCtrl.text = f['pointsForts']?.toString() ?? '';
      _pointsAmeliorerCtrl.text = f['pointsAmeliorer']?.toString() ?? '';
      _mode = 'form';
    });
  }

  Future<void> _submitFiche() async {
    final section = (!_isAdmin && _userVillage != null && _userVillage!.isNotEmpty)
        ? _userVillage!
        : _sectionCtrl.text.trim();
    if (section.isEmpty) return;

    setState(() => _submitting = true);

    final payload = <String, dynamic>{
      'sectionName': section,
      'faitA': _faitACtrl.text.trim().isEmpty ? 'Maradi' : _faitACtrl.text.trim(),
      'reunions': {
        'y2025': _toInt(_reunions2025Ctrl.text),
        'y2026': _toInt(_reunions2026Ctrl.text),
      },
      'preachers': {
        'y2025': _toInt(_preachers2025Ctrl.text),
        'y2026': _toInt(_preachers2026Ctrl.text),
      },
      'mosquesSitu': {
        'total2025': _toInt(_mosques2025Ctrl.text),
        'total2026': _toInt(_mosques2026Ctrl.text),
      },
      'makarantas': {
        'students2025': _toInt(_students2025Ctrl.text),
        'students2026': _toInt(_students2026Ctrl.text),
      },
      'finInterne': {'total2026': _toInt(_finInterneCtrl.text)},
      'finExterne': {'total2026': _toInt(_finExterneCtrl.text)},
      'depensesA': {'total2026': _toInt(_depensesACtrl.text)},
      'depensesB': {'total2026': _toInt(_depensesBCtrl.text)},
      'pointsForts': _pointsFortsCtrl.text.trim(),
      'pointsAmeliorer': _pointsAmeliorerCtrl.text.trim(),
    };
    if (_editingId != null) {
      payload['id'] = _editingId;
    }

    final token = widget.session['accessToken']?.toString() ?? '';
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);
    bool synced = false;

    try {
      final res = await http
          .post(
            Uri.parse('${AppConfig.apiBaseUrl}/api/bilan-2026'),
            headers: {
              'Authorization': 'Bearer $token',
              'Content-Type': 'application/json',
            },
            body: jsonEncode(payload),
          )
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200 || res.statusCode == 201) {
        synced = true;
      }
    } catch (_) {
      synced = false;
    }

    if (!synced) {
      // Save locally in Hive cache so user never loses work offline
      final localFiche = Map<String, dynamic>.from(payload);
      localFiche['id'] = _editingId ?? 'local_${DateTime.now().millisecondsSinceEpoch}';
      localFiche['updatedAt'] = DateTime.now().toIso8601String();
      localFiche['offlinePending'] = true;

      final updatedList = List<Map<String, dynamic>>.from(_fiches);
      final idx = updatedList.indexWhere((e) => e['id'] == localFiche['id']);
      if (idx >= 0) {
        updatedList[idx] = localFiche;
      } else {
        updatedList.insert(0, localFiche);
      }
      await box.put(_cacheKey, updatedList);
      if (mounted) {
        setState(() {
          _fiches = updatedList;
          _isOffline = true;
        });
      }
    } else {
      await _loadBilan();
    }

    if (!mounted) return;
    setState(() {
      _submitting = false;
      _mode = 'display';
    });
    _resetForm();

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(_t('bilanSaved')),
        backgroundColor: const Color(0xFF10B981),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  List<Map<String, dynamic>> get _filteredFiches {
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return _fiches;
    return _fiches.where((f) {
      final s = (f['sectionName'] ?? '').toString().toLowerCase();
      final fa = (f['faitA'] ?? '').toString().toLowerCase();
      return s.contains(q) || fa.contains(q);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final isRtl = widget.locale == 'ar';
    return Directionality(
      textDirection: isRtl ? TextDirection.rtl : TextDirection.ltr,
      child: Scaffold(
        backgroundColor: const Color(0xFF0A0F1A),
        appBar: AppBar(
          backgroundColor: const Color(0xFF0F172A),
          title: Text(
            _t('bilanTitle'),
            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
          ),
          actions: [
            IconButton(
              icon: const Icon(Icons.refresh_rounded),
              onPressed: _loadBilan,
            ),
          ],
        ),
        body: _loading
            ? const Center(
                child: CircularProgressIndicator(color: Color(0xFF10B981)),
              )
            : Column(
                children: [
                  _buildHeaderBanner(),
                  _buildModeToggle(),
                  Expanded(
                    child: _mode == 'display' ? _buildDisplayMode() : _buildFormMode(),
                  ),
                ],
              ),
      ),
    );
  }

  Widget _buildHeaderBanner() {
    final label = _isAdmin
        ? 'ADMIN • Multi-Villages (${_fiches.length})'
        : '${_userVillage ?? "Village"} • Isolé';
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 8),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: _isOffline
            ? const Color(0xFFF59E0B).withValues(alpha: 0.12)
            : const Color(0xFF10B981).withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: _isOffline
              ? const Color(0xFFF59E0B).withValues(alpha: 0.35)
              : const Color(0xFF10B981).withValues(alpha: 0.35),
        ),
      ),
      child: Row(
        children: [
          Icon(
            _isOffline ? Icons.cloud_off_rounded : Icons.verified_user_rounded,
            size: 18,
            color: _isOffline ? const Color(0xFFFBBF24) : const Color(0xFF34D399),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              _isOffline ? '$label (Offline Cache)' : label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.bold,
                color: _isOffline ? const Color(0xFFFBBF24) : const Color(0xFF34D399),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModeToggle() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: const Color(0xFF111827),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
      ),
      child: Row(
        children: [
          Expanded(
            child: _modeBtn(
              active: _mode == 'display',
              label: _t('bilanModeDisplay'),
              icon: Icons.analytics_outlined,
              onTap: () => setState(() => _mode = 'display'),
            ),
          ),
          Expanded(
            child: _modeBtn(
              active: _mode == 'form',
              label: _t('bilanModeAdd'),
              icon: Icons.edit_note_rounded,
              onTap: () => setState(() => _mode = 'form'),
            ),
          ),
        ],
      ),
    );
  }

  Widget _modeBtn({
    required bool active,
    required String label,
    required IconData icon,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: active ? const Color(0xFF10B981) : Colors.transparent,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 16,
              color: active ? Colors.black : Colors.white70,
            ),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                  color: active ? Colors.black : Colors.white70,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDisplayMode() {
    int totalMosques2026 = 0;
    int totalStudents2026 = 0;
    int totalRecettes2026 = 0;

    for (final f in _fiches) {
      final m = (f['mosquesSitu'] as Map?) ?? {};
      final s = (f['makarantas'] as Map?) ?? {};
      final fi = (f['finInterne'] as Map?) ?? {};
      final fe = (f['finExterne'] as Map?) ?? {};
      totalMosques2026 += (m['total2026'] ?? m['y2026'] ?? 0) as int;
      totalStudents2026 += (s['students2026'] ?? s['y2026'] ?? 0) as int;
      totalRecettes2026 +=
          ((fi['total2026'] ?? fi['amount'] ?? 0) as int) +
          ((fe['total2026'] ?? fe['amount'] ?? 0) as int);
    }

    final list = _filteredFiches;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            _kpiTile(_t('mosques2026'), '$totalMosques2026', const Color(0xFF10B981)),
            const SizedBox(width: 10),
            _kpiTile(_t('students2026'), '$totalStudents2026', const Color(0xFF38BDF8)),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            _kpiTile(_t('recettes2026'), '$totalRecettes2026 F', const Color(0xFFFBBF24)),
            const SizedBox(width: 10),
            _kpiTile('Fiches', '${_fiches.length}', const Color(0xFFA855F7)),
          ],
        ),
        const SizedBox(height: 14),
        TextField(
          onChanged: (v) => setState(() => _searchQuery = v),
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration(
            _t('searchHint'),
            icon: Icons.search_rounded,
          ),
        ),
        const SizedBox(height: 14),
        if (list.isEmpty)
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: const Color(0xFF111827),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Colors.white.withValues(alpha: 0.06)),
            ),
            child: Column(
              children: [
                const Icon(Icons.assignment_outlined, size: 40, color: Colors.white38),
                const SizedBox(height: 10),
                Text(
                  _t('subBilan'),
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white54, fontSize: 13),
                ),
              ],
            ),
          )
        else
          ...list.map(_buildFicheCard),
      ],
    );
  }

  Widget _kpiTile(String label, String value, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFF141E30),
              color.withValues(alpha: 0.08),
            ],
          ),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: color.withValues(alpha: 0.25)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: Colors.white60, fontSize: 11),
            ),
            const SizedBox(height: 6),
            Text(
              value,
              style: TextStyle(
                color: color,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFicheCard(Map<String, dynamic> f) {
    final mosques = (f['mosquesSitu'] as Map?) ?? {};
    final makarantas = (f['makarantas'] as Map?) ?? {};
    final reunions = (f['reunions'] as Map?) ?? {};
    final isOfflinePending = f['offlinePending'] == true;

    return GestureDetector(
      onTap: () => _editFiche(f),
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: const Color(0xFF111827),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: isOfflinePending
                ? const Color(0xFFF59E0B).withValues(alpha: 0.4)
                : const Color(0xFF10B981).withValues(alpha: 0.25),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.location_city_rounded, color: Color(0xFF34D399), size: 18),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    f['sectionName']?.toString() ?? 'Section',
                    style: const TextStyle(
                      fontWeight: FontWeight.bold,
                      fontSize: 15,
                      color: Colors.white,
                    ),
                  ),
                ),
                if (isOfflinePending)
                  const Icon(Icons.cloud_upload_outlined, color: Color(0xFFFBBF24), size: 16),
                const SizedBox(width: 6),
                const Icon(Icons.edit_outlined, color: Colors.white38, size: 16),
              ],
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                _chip('${_t('mosques2026')}: ${mosques['total2026'] ?? 0}', const Color(0xFF10B981)),
                _chip('${_t('students2026')}: ${makarantas['students2026'] ?? 0}', const Color(0xFF38BDF8)),
                _chip('${_t('reunions2026')}: ${reunions['y2026'] ?? 0}', const Color(0xFFA855F7)),
              ],
            ),
            if ((f['pointsForts'] ?? '').toString().isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                f['pointsForts'].toString(),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: Colors.white60, fontSize: 12),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _chip(String text, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        text,
        style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w600),
      ),
    );
  }

  Widget _buildFormMode() {
    final villageLocked = !_isAdmin && _userVillage != null && _userVillage!.isNotEmpty;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: ManaraFormCard(
        title: _t('bilanTitle'),
        subtitle: _t('subBilan'),
        icon: Icons.assignment_rounded,
        accentColor: const Color(0xFF10B981),
        submitLabel: _submitting ? '...' : _t('submitBilan'),
        onSubmit: _submitting ? () {} : _submitFiche,
        children: [
          TextField(
            controller: _sectionCtrl,
            readOnly: villageLocked,
            style: const TextStyle(color: Colors.white),
            decoration: manaraFieldDecoration(
              _t('sectionNameLabel'),
              icon: villageLocked ? Icons.lock_outline : Icons.location_on_outlined,
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _faitACtrl,
            style: const TextStyle(color: Colors.white),
            decoration: manaraFieldDecoration(
              _t('faitALabel'),
              icon: Icons.place_outlined,
            ),
          ),
          const SizedBox(height: 14),
          _pairRow(_t('reunions2025'), _reunions2025Ctrl, _t('reunions2026'), _reunions2026Ctrl),
          const SizedBox(height: 12),
          _pairRow(_t('preachers2025'), _preachers2025Ctrl, _t('preachers2026'), _preachers2026Ctrl),
          const SizedBox(height: 12),
          _pairRow(_t('mosques2025'), _mosques2025Ctrl, _t('mosques2026'), _mosques2026Ctrl),
          const SizedBox(height: 12),
          _pairRow(_t('students2025'), _students2025Ctrl, _t('students2026'), _students2026Ctrl),
          const SizedBox(height: 12),
          _pairRow('${_t('recettes2026')} (Int.)', _finInterneCtrl, '${_t('recettes2026')} (Ext.)', _finExterneCtrl),
          const SizedBox(height: 12),
          _pairRow('${_t('depenses2026')} (A)', _depensesACtrl, '${_t('depenses2026')} (B)', _depensesBCtrl),
          const SizedBox(height: 12),
          TextField(
            controller: _pointsFortsCtrl,
            maxLines: 3,
            style: const TextStyle(color: Colors.white),
            decoration: manaraFieldDecoration(
              _t('pointsForts'),
              icon: Icons.star_outline_rounded,
            ),
          ),
        ],
      ),
    );
  }

  Widget _pairRow(
    String labelA,
    TextEditingController ctrlA,
    String labelB,
    TextEditingController ctrlB,
  ) {
    return Row(
      children: [
        Expanded(
          child: TextField(
            controller: ctrlA,
            keyboardType: TextInputType.number,
            style: const TextStyle(color: Colors.white),
            decoration: manaraFieldDecoration(labelA),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: TextField(
            controller: ctrlB,
            keyboardType: TextInputType.number,
            style: const TextStyle(color: Colors.white),
            decoration: manaraFieldDecoration(labelB),
          ),
        ),
      ],
    );
  }
}
