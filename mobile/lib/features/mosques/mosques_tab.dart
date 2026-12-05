import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:http/http.dart' as http;
import 'package:uuid/uuid.dart';
import '../../core/app_config.dart';
import '../../core/app_translations.dart';
import '../../core/offline_sync_engine.dart';
import '../shared/manara_widgets.dart';

class MosquesTab extends StatefulWidget {
  final String locale;
  final Map<String, dynamic> session;
  final Widget syncBanner;
  final TextEditingController mosqueNameController;
  final TextEditingController mosqueCityController;
  final List<Map<String, dynamic>> cachedMosques;
  final VoidCallback onSave;
  final VoidCallback onMosquesUpdated;

  const MosquesTab({
    super.key,
    required this.locale,
    required this.session,
    required this.syncBanner,
    required this.mosqueNameController,
    required this.mosqueCityController,
    required this.cachedMosques,
    required this.onSave,
    required this.onMosquesUpdated,
  });

  @override
  State<MosquesTab> createState() => _MosquesTabState();
}

class _MosquesTabState extends State<MosquesTab> {
  static const String _mosquesFullCacheKey = 'mosques_full_list_v2';
  static const String _extrasCacheKey = 'mosques_extras_v1';

  // 'directory' | 'guards' | 'lessons'
  String _subTab = 'directory';
  bool _showAddMosqueForm = false;
  String? _editingMosqueId;
  bool _loading = true;
  bool _submitting = false;

  // Extended Mosque Form Controllers
  final _villageCtrl = TextEditingController();
  final _imamCtrl = TextEditingController();
  final _deputyImamCtrl = TextEditingController();
  final _muezzinCtrl = TextEditingController();
  final _deputyMuezzinCtrl = TextEditingController();
  final _latCtrl = TextEditingController();
  final _lngCtrl = TextEditingController();

  // Live Data
  List<Map<String, dynamic>> _mosques = [];
  List<Map<String, dynamic>> _guards = [];
  List<Map<String, dynamic>> _attendance = [];
  List<Map<String, dynamic>> _lessons = [];
  String _selectedDate = DateTime.now().toIso8601String().split('T')[0];

  String _t(String key) => AppTranslations.get(key, widget.locale);

  String get _token => (widget.session['accessToken'] ?? '').toString();
  String get _staffId => (widget.session['userId'] ?? 'STAFF_MOBILE').toString();

  @override
  void initState() {
    super.initState();
    _mosques = List<Map<String, dynamic>>.from(widget.cachedMosques);
    _loadAll();
  }

  @override
  void dispose() {
    _villageCtrl.dispose();
    _imamCtrl.dispose();
    _deputyImamCtrl.dispose();
    _muezzinCtrl.dispose();
    _deputyMuezzinCtrl.dispose();
    _latCtrl.dispose();
    _lngCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() => _loading = true);
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);

    // 1. Fetch Mosques (with full staff + GPS)
    try {
      final mRes = await http
          .get(
            Uri.parse('${AppConfig.apiBaseUrl}/api/mosques'),
            headers: {'Authorization': 'Bearer $_token'},
          )
          .timeout(const Duration(seconds: 10));
      if (mRes.statusCode == 200) {
        final data = jsonDecode(mRes.body) as Map<String, dynamic>;
        final raw = (data['mosques'] as List?) ?? [];
        final parsed = raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        await box.put(_mosquesFullCacheKey, parsed);
        await OfflineSyncEngine.saveCachedMosques(parsed);
        _mosques = parsed;
      }
    } catch (_) {
      final cached = (box.get(_mosquesFullCacheKey) as List?) ?? widget.cachedMosques;
      _mosques = cached.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    }

    // 2. Fetch Guards, Attendance, and Majalis al-Ilm Lessons
    try {
      final eRes = await http
          .get(
            Uri.parse('${AppConfig.apiBaseUrl}/api/mosques/extras'),
            headers: {'Authorization': 'Bearer $_token'},
          )
          .timeout(const Duration(seconds: 10));
      if (eRes.statusCode == 200) {
        final data = jsonDecode(eRes.body) as Map<String, dynamic>;
        _guards = ((data['guards'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _attendance = ((data['attendance'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _lessons = ((data['lessons'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();

        await box.put(_extrasCacheKey, {
          'guards': _guards,
          'attendance': _attendance,
          'lessons': _lessons,
        });
      }
    } catch (_) {
      final cachedExtras = box.get(_extrasCacheKey);
      if (cachedExtras is Map) {
        _guards = ((cachedExtras['guards'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _attendance = ((cachedExtras['attendance'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _lessons = ((cachedExtras['lessons'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
      }
    }

    if (mounted) {
      widget.onMosquesUpdated();
      setState(() => _loading = false);
    }
  }

  void _snack(String msg, Color color) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg, style: const TextStyle(fontWeight: FontWeight.bold)),
        backgroundColor: color,
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  Future<bool> _confirmDelete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: ManaraColors.surface,
        title: Text(_t('confirmDeleteTitle'), style: const TextStyle(color: Colors.white)),
        content: Text(_t('confirmDeleteMsg'), style: const TextStyle(color: Colors.white70)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(_t('cancel')),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFFF43F5E),
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(_t('deleteAction'), style: const TextStyle(fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
    return confirmed == true;
  }

  void _clearMosqueForm() {
    _editingMosqueId = null;
    widget.mosqueNameController.clear();
    widget.mosqueCityController.clear();
    _villageCtrl.clear();
    _imamCtrl.clear();
    _deputyImamCtrl.clear();
    _muezzinCtrl.clear();
    _deputyMuezzinCtrl.clear();
    _latCtrl.clear();
    _lngCtrl.clear();
  }

  void _startEditMosque(Map<String, dynamic> m) {
    setState(() {
      _editingMosqueId = m['id']?.toString();
      widget.mosqueNameController.text = (m['name'] ?? '').toString();
      widget.mosqueCityController.text = (m['city'] ?? '').toString();
      _villageCtrl.text = (m['village'] ?? '').toString();
      _imamCtrl.text = _staffByRole(m, 'IMAM');
      _deputyImamCtrl.text = _staffByRole(m, 'DEPUTY_IMAM');
      _muezzinCtrl.text = _staffByRole(m, 'MUEZZIN');
      _deputyMuezzinCtrl.text = _staffByRole(m, 'DEPUTY_MUEZZIN');
      _latCtrl.text = m['latitude'] != null ? m['latitude'].toString() : '';
      _lngCtrl.text = m['longitude'] != null ? m['longitude'].toString() : '';
      _showAddMosqueForm = true;
    });
  }

  Future<void> _deleteMosque(Map<String, dynamic> m) async {
    final id = m['id']?.toString() ?? '';
    if (id.isEmpty) return;
    if (!await _confirmDelete()) return;

    try {
      final res = await http
          .delete(
            Uri.parse('${AppConfig.apiBaseUrl}/api/mosques?id=${Uri.encodeComponent(id)}'),
            headers: {'Authorization': 'Bearer $_token'},
          )
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200) {
        await _loadAll();
        _snack(_t('deletedSuccess'), ManaraColors.emerald);
      } else {
        final body = jsonDecode(res.body) as Map<String, dynamic>;
        _snack((body['error'] ?? 'Error').toString(), const Color(0xFFF43F5E));
      }
    } catch (_) {
      _snack(_t('syncFailed'), const Color(0xFFD97706));
    }
  }

  Future<void> _submitMosque() async {
    final name = widget.mosqueNameController.text.trim();
    if (name.isEmpty) return;

    setState(() => _submitting = true);
    final isEdit = _editingMosqueId != null && _editingMosqueId!.isNotEmpty;
    final payload = <String, dynamic>{
      'name': name,
      'type': 'JUMA',
      'city': widget.mosqueCityController.text.trim().isEmpty
          ? 'Maradi'
          : widget.mosqueCityController.text.trim(),
      'village': _villageCtrl.text.trim(),
      'capacity': 150,
      'imamName': _imamCtrl.text.trim(),
      'deputyImamName': _deputyImamCtrl.text.trim(),
      'muezzinName': _muezzinCtrl.text.trim(),
      'deputyMuezzinName': _deputyMuezzinCtrl.text.trim(),
    };
    if (isEdit) {
      payload['id'] = _editingMosqueId;
    }
    if (_latCtrl.text.trim().isNotEmpty) {
      payload['latitude'] = double.tryParse(_latCtrl.text.trim());
    }
    if (_lngCtrl.text.trim().isNotEmpty) {
      payload['longitude'] = double.tryParse(_lngCtrl.text.trim());
    }

    bool syncedOnline = false;
    try {
      final uri = Uri.parse('${AppConfig.apiBaseUrl}/api/mosques');
      final headers = {
        'Authorization': 'Bearer $_token',
        'Content-Type': 'application/json',
      };
      final res = isEdit
          ? await http
              .patch(uri, headers: headers, body: jsonEncode(payload))
              .timeout(const Duration(seconds: 12))
          : await http
              .post(uri, headers: headers, body: jsonEncode(payload))
              .timeout(const Duration(seconds: 12));
      if (res.statusCode == 200 || res.statusCode == 201) {
        syncedOnline = true;
      }
    } catch (_) {
      syncedOnline = false;
    }

    if (!syncedOnline && !isEdit) {
      await OfflineSyncEngine.recordFieldAction(
        entityType: 'MOSQUE',
        entityId: const Uuid().v4(),
        action: SyncAction.insert,
        payload: payload,
        staffId: _staffId,
      );
    }

    _clearMosqueForm();

    if (mounted) {
      setState(() {
        _submitting = false;
        _showAddMosqueForm = false;
      });
      await _loadAll();
      _snack(
        syncedOnline
            ? (isEdit ? _t('updatedSuccess') : _t('savedOnline'))
            : _t('savedOfflinePending'),
        syncedOnline ? ManaraColors.emerald : const Color(0xFFD97706),
      );
    }
  }

  Future<void> _deleteExtra(String kind, String id) async {
    if (id.isEmpty) return;
    if (!await _confirmDelete()) return;

    try {
      final res = await http
          .delete(
            Uri.parse(
              '${AppConfig.apiBaseUrl}/api/mosques/extras?kind=$kind&id=${Uri.encodeComponent(id)}',
            ),
            headers: {'Authorization': 'Bearer $_token'},
          )
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200) {
        await _loadAll();
        _snack(_t('deletedSuccess'), ManaraColors.emerald);
      }
    } catch (_) {
      _snack(_t('syncFailed'), const Color(0xFFD97706));
    }
  }

  Future<void> _openAddGuardSheet({Map<String, dynamic>? existing}) async {
    final isEdit = existing != null;
    final nameCtrl = TextEditingController(text: existing?['full_name']?.toString() ?? '');
    final phoneCtrl = TextEditingController(text: existing?['phone']?.toString() ?? '');
    String selectedMosqueId = existing?['mosque_id']?.toString() ??
        (_mosques.isNotEmpty ? (_mosques.first['id']?.toString() ?? '') : '');
    String shift = existing?['status'] == 'NIGHT_SHIFT' ? 'NIGHT_SHIFT' : 'DAY_SHIFT';

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: ManaraColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            20,
            20,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                isEdit ? '${_t('editAction')} • ${_t('guardNameLabel')}' : _t('addGuardBtn'),
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 14),
              if (_mosques.isNotEmpty) ...[
                DropdownButtonFormField<String>(
                  initialValue: _mosques.any((m) => m['id']?.toString() == selectedMosqueId)
                      ? selectedMosqueId
                      : null,
                  decoration: manaraFieldDecoration(_t('navMosques'), icon: Icons.mosque_outlined),
                  dropdownColor: ManaraColors.surface,
                  items: _mosques
                      .map((m) => DropdownMenuItem<String>(
                            value: m['id']?.toString(),
                            child: Text((m['name'] ?? '').toString()),
                          ))
                      .toList(),
                  onChanged: (v) => setModalState(() => selectedMosqueId = v ?? ''),
                ),
                const SizedBox(height: 10),
              ],
              TextField(
                controller: nameCtrl,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('guardNameLabel'), icon: Icons.person_outline),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: phoneCtrl,
                keyboardType: TextInputType.phone,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('guardPhoneLabel'), icon: Icons.phone_outlined),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: ChoiceChip(
                      label: Text(_t('dayShiftLabel')),
                      selected: shift == 'DAY_SHIFT',
                      selectedColor: ManaraColors.sky.withValues(alpha: 0.25),
                      onSelected: (_) => setModalState(() => shift = 'DAY_SHIFT'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: ChoiceChip(
                      label: Text(_t('nightShiftLabel')),
                      selected: shift == 'NIGHT_SHIFT',
                      selectedColor: const Color(0xFFA855F7).withValues(alpha: 0.25),
                      onSelected: (_) => setModalState(() => shift = 'NIGHT_SHIFT'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: ManaraColors.sky,
                  foregroundColor: Colors.black,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                onPressed: () async {
                  if (nameCtrl.text.trim().isEmpty) return;
                  final body = <String, dynamic>{
                    'kind': 'GUARD',
                    'mosqueId': selectedMosqueId,
                    'fullName': nameCtrl.text.trim(),
                    'phone': phoneCtrl.text.trim(),
                    'shift': shift,
                  };
                  if (isEdit) body['id'] = existing['id'];

                  try {
                    final uri = Uri.parse('${AppConfig.apiBaseUrl}/api/mosques/extras');
                    final headers = {
                      'Authorization': 'Bearer $_token',
                      'Content-Type': 'application/json',
                    };
                    final res = isEdit
                        ? await http
                            .patch(uri, headers: headers, body: jsonEncode(body))
                            .timeout(const Duration(seconds: 10))
                        : await http
                            .post(uri, headers: headers, body: jsonEncode(body))
                            .timeout(const Duration(seconds: 10));
                    if (ctx.mounted) Navigator.pop(ctx);
                    if (res.statusCode == 200 || res.statusCode == 201) {
                      await _loadAll();
                      _snack(
                        isEdit ? _t('updatedSuccess') : _t('savedOnline'),
                        ManaraColors.emerald,
                      );
                    }
                  } catch (_) {
                    if (ctx.mounted) Navigator.pop(ctx);
                    _snack(_t('savedOfflinePending'), const Color(0xFFD97706));
                  }
                },
                child: Text(
                  isEdit ? _t('save') : _t('saveAndSync'),
                  style: const TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
        ),
      ),
    );

    nameCtrl.dispose();
    phoneCtrl.dispose();
  }

  Future<void> _markAttendance(Map<String, dynamic> guard, String status) async {
    final guardId = (guard['id'] ?? '').toString();
    final guardName = (guard['full_name'] ?? '').toString();
    final mosqueId = (guard['mosque_id'] ?? '').toString();
    final mosqueMap = guard['mosques'] is Map ? guard['mosques'] as Map : null;
    final mosqueName = (mosqueMap?['name'] ?? '').toString();

    setState(() {
      _attendance.removeWhere((a) => a['guardId'] == guardId && a['date'] == _selectedDate);
      _attendance.insert(0, {
        'id': 'local_${DateTime.now().millisecondsSinceEpoch}',
        'guardId': guardId,
        'guardName': guardName,
        'mosqueId': mosqueId,
        'mosqueName': mosqueName,
        'date': _selectedDate,
        'status': status,
      });
    });

    try {
      final res = await http
          .post(
            Uri.parse('${AppConfig.apiBaseUrl}/api/mosques/extras'),
            headers: {
              'Authorization': 'Bearer $_token',
              'Content-Type': 'application/json',
            },
            body: jsonEncode({
              'kind': 'ATTENDANCE',
              'guardId': guardId,
              'guardName': guardName,
              'mosqueId': mosqueId,
              'mosqueName': mosqueName,
              'date': _selectedDate,
              'status': status,
              'shift': (guard['status'] ?? 'DAY_SHIFT').toString(),
            }),
          )
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200 || res.statusCode == 201) {
        _snack(_t('savedOnline'), ManaraColors.emerald);
      }
    } catch (_) {
      _snack(_t('savedOfflinePending'), const Color(0xFFD97706));
    }
  }

  Future<void> _openAddLessonSheet({Map<String, dynamic>? existing}) async {
    final isEdit = existing != null;
    final titleCtrl = TextEditingController(text: existing?['title']?.toString() ?? '');
    final teacherCtrl = TextEditingController(text: existing?['teacherName']?.toString() ?? '');
    final bookCtrl = TextEditingController(text: existing?['subjectBook']?.toString() ?? '');
    final scheduleCtrl = TextEditingController(text: existing?['schedule']?.toString() ?? '');
    final notesCtrl = TextEditingController(text: existing?['notes']?.toString() ?? '');
    String selectedMosqueId = existing?['mosqueId']?.toString() ??
        (_mosques.isNotEmpty ? (_mosques.first['id']?.toString() ?? '') : '');

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: ManaraColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(
            20,
            20,
            20,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                isEdit ? '${_t('editAction')} • ${_t('tabLessons')}' : _t('addLessonBtn'),
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 14),
              if (_mosques.isNotEmpty) ...[
                DropdownButtonFormField<String>(
                  initialValue: _mosques.any((m) => m['id']?.toString() == selectedMosqueId)
                      ? selectedMosqueId
                      : null,
                  decoration: manaraFieldDecoration(_t('navMosques'), icon: Icons.mosque_outlined),
                  dropdownColor: ManaraColors.surface,
                  items: _mosques
                      .map((m) => DropdownMenuItem<String>(
                            value: m['id']?.toString(),
                            child: Text((m['name'] ?? '').toString()),
                          ))
                      .toList(),
                  onChanged: (v) => setModalState(() => selectedMosqueId = v ?? ''),
                ),
                const SizedBox(height: 10),
              ],
              TextField(
                controller: titleCtrl,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('lessonTitleLabel'), icon: Icons.school_outlined),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: teacherCtrl,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('teacherNameLabel'), icon: Icons.person_outline),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: bookCtrl,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('subjectBookLabel'), icon: Icons.menu_book_outlined),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: scheduleCtrl,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('lessonScheduleLabel'), icon: Icons.schedule_rounded),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: notesCtrl,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('notesLabel'), icon: Icons.notes_rounded),
              ),
              const SizedBox(height: 16),
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFFFBBF24),
                  foregroundColor: Colors.black,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                onPressed: () async {
                  if (titleCtrl.text.trim().isEmpty || bookCtrl.text.trim().isEmpty) return;
                  final body = <String, dynamic>{
                    'kind': 'LESSON',
                    'mosqueId': selectedMosqueId,
                    'title': titleCtrl.text.trim(),
                    'teacherName': teacherCtrl.text.trim(),
                    'subjectBook': bookCtrl.text.trim(),
                    'schedule': scheduleCtrl.text.trim(),
                    'notes': notesCtrl.text.trim(),
                  };
                  if (isEdit) body['id'] = existing['id'];

                  try {
                    final uri = Uri.parse('${AppConfig.apiBaseUrl}/api/mosques/extras');
                    final headers = {
                      'Authorization': 'Bearer $_token',
                      'Content-Type': 'application/json',
                    };
                    final res = isEdit
                        ? await http
                            .patch(uri, headers: headers, body: jsonEncode(body))
                            .timeout(const Duration(seconds: 10))
                        : await http
                            .post(uri, headers: headers, body: jsonEncode(body))
                            .timeout(const Duration(seconds: 10));
                    if (ctx.mounted) Navigator.pop(ctx);
                    if (res.statusCode == 200 || res.statusCode == 201) {
                      await _loadAll();
                      _snack(
                        isEdit ? _t('updatedSuccess') : _t('savedOnline'),
                        ManaraColors.emerald,
                      );
                    }
                  } catch (_) {
                    if (ctx.mounted) Navigator.pop(ctx);
                    _snack(_t('savedOfflinePending'), const Color(0xFFD97706));
                  }
                },
                child: Text(
                  isEdit ? _t('save') : _t('saveAndSync'),
                  style: const TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
        ),
      ),
    );

    titleCtrl.dispose();
    teacherCtrl.dispose();
    bookCtrl.dispose();
    scheduleCtrl.dispose();
    notesCtrl.dispose();
  }

  String _staffByRole(Map<String, dynamic> mosque, String roleCode) {
    final staff = mosque['mosque_staff'];
    if (staff is List) {
      for (final s in staff) {
        if (s is Map && (s['role'] ?? '').toString().toUpperCase() == roleCode) {
          return (s['full_name'] ?? '').toString();
        }
      }
    }
    return '';
  }

  String? _guardAttendanceStatus(String guardId) {
    for (final a in _attendance) {
      if (a['guardId']?.toString() == guardId && a['date']?.toString() == _selectedDate) {
        return a['status']?.toString();
      }
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        // Top 3 Sub-Tabs Switcher
        Container(
          margin: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          padding: const EdgeInsets.all(4),
          decoration: BoxDecoration(
            color: ManaraColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
          ),
          child: Row(
            children: [
              _subTabBtn('directory', _t('tabMosquesDir'), Icons.mosque_rounded, ManaraColors.emerald),
              _subTabBtn('guards', _t('tabGuards'), Icons.shield_rounded, ManaraColors.sky),
              _subTabBtn('lessons', _t('tabLessons'), Icons.school_rounded, const Color(0xFFFBBF24)),
            ],
          ),
        ),

        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator(color: ManaraColors.emerald))
              : _subTab == 'directory'
                  ? _buildDirectoryTab()
                  : _subTab == 'guards'
                      ? _buildGuardsTab()
                      : _buildLessonsTab(),
        ),
      ],
    );
  }

  Widget _subTabBtn(String id, String label, IconData icon, Color color) {
    final active = _subTab == id;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _subTab = id),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 4),
          decoration: BoxDecoration(
            color: active ? color : Colors.transparent,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 15, color: active ? Colors.black : color),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    color: active ? Colors.black : Colors.white70,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildDirectoryTab() {
    return RefreshIndicator(
      color: ManaraColors.emerald,
      onRefresh: _loadAll,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  '${_t('navMosques')} (${_mosques.length})',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                  ),
                ),
              ),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor:
                      _showAddMosqueForm ? const Color(0xFF334155) : ManaraColors.emerald,
                  foregroundColor: _showAddMosqueForm ? Colors.white : Colors.black,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                onPressed: () {
                  setState(() {
                    if (_showAddMosqueForm) {
                      _clearMosqueForm();
                      _showAddMosqueForm = false;
                    } else {
                      _clearMosqueForm();
                      _showAddMosqueForm = true;
                    }
                  });
                },
                icon: Icon(_showAddMosqueForm ? Icons.list_rounded : Icons.add_rounded, size: 16),
                label: Text(
                  _showAddMosqueForm ? _t('viewMosquesBtn') : _t('addMosqueBtn'),
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (_showAddMosqueForm)
            ManaraFormCard(
              title: _editingMosqueId != null
                  ? '${_t('editAction')} • ${_t('navMosques')}'
                  : _t('newMosque'),
              icon: Icons.mosque_rounded,
              accentColor: ManaraColors.emeraldBright,
              children: [
                TextField(
                  controller: widget.mosqueNameController,
                  style: const TextStyle(color: Colors.white),
                  decoration: manaraFieldDecoration('${_t('mosqueName')} *', icon: Icons.mosque_outlined),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: widget.mosqueCityController,
                        style: const TextStyle(color: Colors.white),
                        decoration: manaraFieldDecoration(_t('mosqueCity')),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: _villageCtrl,
                        style: const TextStyle(color: Colors.white),
                        decoration: manaraFieldDecoration(_t('sectionNameLabel')),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _imamCtrl,
                        style: const TextStyle(color: Colors.white),
                        decoration: manaraFieldDecoration(_t('imamNameLabel')),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: _deputyImamCtrl,
                        style: const TextStyle(color: Colors.white),
                        decoration: manaraFieldDecoration(_t('deputyImamLabel')),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _muezzinCtrl,
                        style: const TextStyle(color: Colors.white),
                        decoration: manaraFieldDecoration(_t('muezzinNameLabel')),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: _deputyMuezzinCtrl,
                        style: const TextStyle(color: Colors.white),
                        decoration: manaraFieldDecoration(_t('deputyMuezzinLabel')),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  _t('geoLocationTitle'),
                  style: const TextStyle(
                    color: ManaraColors.emeraldBright,
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _latCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
                        style: const TextStyle(color: Colors.white),
                        decoration: manaraFieldDecoration(_t('latitudeLabel')),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: _lngCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
                        style: const TextStyle(color: Colors.white),
                        decoration: manaraFieldDecoration(_t('longitudeLabel')),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: ManaraColors.emerald,
                    foregroundColor: Colors.black,
                    minimumSize: const Size.fromHeight(50),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  ),
                  onPressed: _submitting ? null : _submitMosque,
                  icon: _submitting
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black),
                        )
                      : Icon(
                          _editingMosqueId != null
                              ? Icons.save_rounded
                              : Icons.add_location_alt_rounded,
                        ),
                  label: Text(
                    _editingMosqueId != null ? _t('save') : _t('saveAndSync'),
                    style: const TextStyle(fontWeight: FontWeight.w900),
                  ),
                ),
              ],
            )
          else
            ..._mosques.map(_buildMosqueCard),
        ],
      ),
    );
  }

  Widget _buildMosqueCard(Map<String, dynamic> m) {
    final imam = _staffByRole(m, 'IMAM');
    final depImam = _staffByRole(m, 'DEPUTY_IMAM');
    final muezzin = _staffByRole(m, 'MUEZZIN');
    final depMuezzin = _staffByRole(m, 'DEPUTY_MUEZZIN');
    final lat = m['latitude'];
    final lng = m['longitude'];
    final hasGps = lat != null && lng != null;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: ManaraColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: ManaraColors.emerald.withValues(alpha: 0.25)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: ManaraColors.emerald.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(11),
                ),
                child: const Icon(Icons.mosque_rounded, color: ManaraColors.emeraldBright, size: 19),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      (m['name'] ?? '').toString(),
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                      ),
                    ),
                    Text(
                      [m['city'], m['village']]
                          .where((e) => e != null && e.toString().trim().isNotEmpty)
                          .join(' — '),
                      style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11.5),
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: _t('editAction'),
                icon: const Icon(Icons.edit_outlined, size: 19, color: ManaraColors.emeraldBright),
                onPressed: () => _startEditMosque(m),
              ),
              IconButton(
                tooltip: _t('deleteAction'),
                icon: const Icon(Icons.delete_outline_rounded, size: 19, color: Color(0xFFFB7185)),
                onPressed: () => _deleteMosque(m),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              _miniStaffBox(_t('imamNameLabel'), imam.isNotEmpty ? imam : '—', ManaraColors.emeraldBright),
              const SizedBox(width: 8),
              _miniStaffBox(_t('deputyImamLabel'), depImam.isNotEmpty ? depImam : '—', ManaraColors.teal),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              _miniStaffBox(_t('muezzinNameLabel'), muezzin.isNotEmpty ? muezzin : '—', ManaraColors.sky),
              const SizedBox(width: 8),
              _miniStaffBox(_t('deputyMuezzinLabel'), depMuezzin.isNotEmpty ? depMuezzin : '—', const Color(0xFFC084FC)),
            ],
          ),
          if (hasGps) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
              decoration: BoxDecoration(
                color: ManaraColors.bgPrimary,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                children: [
                  const Icon(Icons.location_on_rounded, size: 15, color: ManaraColors.emeraldBright),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      'GPS: $lat, $lng',
                      style: const TextStyle(
                        color: Color(0xFFCBD5E1),
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _miniStaffBox(String label, String value, Color accent) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(
          color: ManaraColors.bgPrimary,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: Colors.white.withValues(alpha: 0.06)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(color: accent, fontSize: 10, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 2),
            Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildGuardsTab() {
    final presentCount =
        _guards.where((g) => _guardAttendanceStatus(g['id'].toString()) == 'PRESENT').length;
    final absentCount =
        _guards.where((g) => _guardAttendanceStatus(g['id'].toString()) == 'ABSENT').length;

    return RefreshIndicator(
      color: ManaraColors.sky,
      onRefresh: _loadAll,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
        children: [
          Row(
            children: [
              _statBox(_t('tabGuards'), '${_guards.length}', ManaraColors.sky),
              const SizedBox(width: 8),
              _statBox(_t('statusPresent'), '$presentCount', ManaraColors.emeraldBright),
              const SizedBox(width: 8),
              _statBox(_t('statusAbsent'), '$absentCount', const Color(0xFFFB7185)),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: Colors.white,
                    side: BorderSide(color: Colors.white.withValues(alpha: 0.14)),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: () async {
                    final picked = await showDatePicker(
                      context: context,
                      initialDate: DateTime.tryParse(_selectedDate) ?? DateTime.now(),
                      firstDate: DateTime(2023),
                      lastDate: DateTime(2035),
                    );
                    if (picked != null) {
                      setState(() => _selectedDate = picked.toIso8601String().split('T')[0]);
                    }
                  },
                  icon: const Icon(Icons.calendar_today_rounded, size: 15, color: ManaraColors.sky),
                  label: Text(_selectedDate, style: const TextStyle(fontSize: 12)),
                ),
              ),
              const SizedBox(width: 10),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: ManaraColors.sky,
                  foregroundColor: Colors.black,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                onPressed: () => _openAddGuardSheet(),
                icon: const Icon(Icons.person_add_alt_1_rounded, size: 16),
                label: Text(_t('addGuardBtn'), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (_guards.isEmpty)
            Container(
              padding: const EdgeInsets.all(26),
              decoration: BoxDecoration(
                color: ManaraColors.surface,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Text(
                _t('noGuardsYet'),
                textAlign: TextAlign.center,
                style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
              ),
            )
          else
            ..._guards.map((g) {
              final gId = g['id'].toString();
              final status = _guardAttendanceStatus(gId);
              final mMap = g['mosques'] is Map ? g['mosques'] as Map : null;
              final shiftText = g['status'] == 'NIGHT_SHIFT'
                  ? _t('nightShiftLabel')
                  : _t('dayShiftLabel');

              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: ManaraColors.surface,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.shield_rounded, color: ManaraColors.sky, size: 19),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                (g['full_name'] ?? '').toString(),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w800,
                                  fontSize: 14.5,
                                ),
                              ),
                              Text(
                                '$shiftText • ${mMap?["name"] ?? "—"} ${g["phone"] != null ? "• ${g["phone"]}" : ""}',
                                style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11.5),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          tooltip: _t('editAction'),
                          icon: const Icon(Icons.edit_outlined, size: 18, color: ManaraColors.sky),
                          onPressed: () => _openAddGuardSheet(existing: g),
                        ),
                        IconButton(
                          tooltip: _t('deleteAction'),
                          icon: const Icon(Icons.delete_outline_rounded, size: 18, color: Color(0xFFFB7185)),
                          onPressed: () => _deleteExtra('GUARD', gId),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        _attBtn(g, 'PRESENT', _t('statusPresent'), ManaraColors.emerald, status == 'PRESENT'),
                        const SizedBox(width: 6),
                        _attBtn(g, 'ABSENT', _t('statusAbsent'), const Color(0xFFF43F5E), status == 'ABSENT'),
                        const SizedBox(width: 6),
                        _attBtn(g, 'EXCUSED', _t('statusExcused'), const Color(0xFFFBBF24), status == 'EXCUSED'),
                      ],
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _statBox(String label, String val, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(11),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: color.withValues(alpha: 0.3)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: color, fontSize: 10.5, fontWeight: FontWeight.w700)),
            const SizedBox(height: 3),
            Text(val, style: TextStyle(color: color, fontSize: 18, fontWeight: FontWeight.w900)),
          ],
        ),
      ),
    );
  }

  Widget _attBtn(
    Map<String, dynamic> guard,
    String code,
    String label,
    Color color,
    bool active,
  ) {
    return Expanded(
      child: GestureDetector(
        onTap: () => _markAttendance(guard, code),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 8),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: active ? color : ManaraColors.bgPrimary,
            borderRadius: BorderRadius.circular(11),
            border: Border.all(color: active ? color : Colors.white.withValues(alpha: 0.1)),
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w800,
              color: active ? Colors.black : Colors.white70,
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLessonsTab() {
    return RefreshIndicator(
      color: const Color(0xFFFBBF24),
      onRefresh: _loadAll,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  '${_t('tabLessons')} (${_lessons.length})',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                  ),
                ),
              ),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFFFBBF24),
                  foregroundColor: Colors.black,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                onPressed: () => _openAddLessonSheet(),
                icon: const Icon(Icons.add_rounded, size: 16),
                label: Text(
                  _t('addLessonBtn'),
                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (_lessons.isEmpty)
            Container(
              padding: const EdgeInsets.all(26),
              decoration: BoxDecoration(
                color: ManaraColors.surface,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Text(
                _t('noLessonsYet'),
                textAlign: TextAlign.center,
                style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
              ),
            )
          else
            ..._lessons.map((l) {
              final lId = (l['id'] ?? '').toString();
              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(15),
                decoration: BoxDecoration(
                  color: ManaraColors.surface,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: const Color(0xFFFBBF24).withValues(alpha: 0.28)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                          decoration: BoxDecoration(
                            color: ManaraColors.emerald.withValues(alpha: 0.16),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            (l['mosqueName'] ?? '—').toString(),
                            style: const TextStyle(
                              color: ManaraColors.emeraldBright,
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        const Spacer(),
                        IconButton(
                          tooltip: _t('editAction'),
                          icon: const Icon(Icons.edit_outlined, size: 18, color: Color(0xFFFBBF24)),
                          onPressed: () => _openAddLessonSheet(existing: l),
                        ),
                        IconButton(
                          tooltip: _t('deleteAction'),
                          icon: const Icon(Icons.delete_outline_rounded, size: 18, color: Color(0xFFFB7185)),
                          onPressed: () => _deleteExtra('LESSON', lId),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      (l['title'] ?? '').toString(),
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w900,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFBBF24).withValues(alpha: 0.10),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: const Color(0xFFFBBF24).withValues(alpha: 0.28)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _t('subjectBookLabel'),
                            style: const TextStyle(
                              color: Color(0xFFFBBF24),
                              fontSize: 10.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            (l['subjectBook'] ?? '').toString(),
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 13.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        const Icon(Icons.school_rounded, size: 15, color: Color(0xFFFBBF24)),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            '${_t('teacherNameLabel')}: ${l['teacherName'] ?? "—"}',
                            style: const TextStyle(color: Colors.white70, fontSize: 12),
                          ),
                        ),
                      ],
                    ),
                    if ((l['schedule'] ?? '').toString().isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          const Icon(Icons.schedule_rounded, size: 15, color: ManaraColors.sky),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              l['schedule'].toString(),
                              style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 12),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}
