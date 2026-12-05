import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:http/http.dart' as http;
import '../../core/app_config.dart';
import '../../core/app_translations.dart';
import '../../core/offline_sync_engine.dart';
import '../shared/manara_widgets.dart';

class QuranTab extends StatefulWidget {
  final String locale;
  final Map<String, dynamic> session;
  final Widget syncBanner;
  final TextEditingController studentController;
  final TextEditingController surahController;
  final VoidCallback onSave;

  const QuranTab({
    super.key,
    required this.locale,
    required this.session,
    required this.syncBanner,
    required this.studentController,
    required this.surahController,
    required this.onSave,
  });

  @override
  State<QuranTab> createState() => _QuranTabState();
}

class _QuranTabState extends State<QuranTab> {
  static const String _cacheKey = 'cached_quran_schools_v1';

  static const List<String> _availablePresets = [
    'مصاحف',
    'ألواح خشبية',
    'سبورات',
    'حُصر وسجاد',
    'طاولات ومقاعد',
    'مكبر صوت',
    'أقلام وطباشير',
  ];

  static const List<String> _missingPresets = [
    'مصاحف ورش',
    'ألواح خشبية',
    'حُصر وسجاد',
    'سبورات',
    'طاولات ومقاعد',
    'سقف / مظلة',
    'خزان مياه',
    'طاقة شمسية',
  ];

  String _subTab = 'schools'; // 'schools' | 'recitation'
  bool _showForm = false;
  String? _editingId;
  bool _loading = true;
  bool _submitting = false;
  String _searchQuery = '';
  List<Map<String, dynamic>> _schools = [];

  // School Form Controllers
  final _nameCtrl = TextEditingController();
  final _cityCtrl = TextEditingController(text: 'Maradi');
  final _villageCtrl = TextEditingController();
  final _mosqueCtrl = TextEditingController();
  final _directorCtrl = TextEditingController();
  final _deputyCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _classesCtrl = TextEditingController(text: '3');
  final _teachersCtrl = TextEditingController(text: '4');
  final _boysCtrl = TextEditingController(text: '0');
  final _girlsCtrl = TextEditingController(text: '0');
  final _hafizCtrl = TextEditingController(text: '0');
  final _latCtrl = TextEditingController();
  final _lngCtrl = TextEditingController();
  final _toolsNotesCtrl = TextEditingController();
  final _problemsCtrl = TextEditingController();

  String _buildingType = 'DUR';
  String _urgencyLevel = 'NORMAL';
  bool _hasAccreditation = true;
  bool _hasWater = true;
  bool _hasElectricity = false;
  List<String> _toolsAvailable = [];
  List<String> _toolsMissing = [];

  String _t(String key) => AppTranslations.get(key, widget.locale);
  String get _token => (widget.session['accessToken'] ?? '').toString();

  @override
  void initState() {
    super.initState();
    _loadSchools();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _cityCtrl.dispose();
    _villageCtrl.dispose();
    _mosqueCtrl.dispose();
    _directorCtrl.dispose();
    _deputyCtrl.dispose();
    _phoneCtrl.dispose();
    _classesCtrl.dispose();
    _teachersCtrl.dispose();
    _boysCtrl.dispose();
    _girlsCtrl.dispose();
    _hafizCtrl.dispose();
    _latCtrl.dispose();
    _lngCtrl.dispose();
    _toolsNotesCtrl.dispose();
    _problemsCtrl.dispose();
    super.dispose();
  }

  int _asInt(dynamic v) {
    if (v is int) return v;
    if (v is num) return v.toInt();
    return int.tryParse(v?.toString() ?? '') ?? 0;
  }

  List<String> _asStringList(dynamic v) {
    if (v is List) return v.map((e) => e.toString()).where((e) => e.isNotEmpty).toList();
    return [];
  }

  Future<void> _loadSchools() async {
    setState(() => _loading = true);
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);

    try {
      final res = await http
          .get(
            Uri.parse('${AppConfig.apiBaseUrl}/api/quran/schools'),
            headers: {'Authorization': 'Bearer $_token'},
          )
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200) {
        final data = jsonDecode(res.body) as Map<String, dynamic>;
        final raw = (data['schools'] as List?) ?? [];
        final parsed = raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        await box.put(_cacheKey, parsed);
        if (mounted) {
          setState(() {
            _schools = parsed;
            _loading = false;
          });
        }
        return;
      }
    } catch (_) {
      // Fallback to cache
    }

    final cached = (box.get(_cacheKey) as List?) ?? [];
    final parsedCached = cached.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    if (mounted) {
      setState(() {
        _schools = parsedCached;
        _loading = false;
      });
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

  void _resetForm() {
    _editingId = null;
    _nameCtrl.clear();
    _cityCtrl.text = 'Maradi';
    _villageCtrl.clear();
    _mosqueCtrl.clear();
    _directorCtrl.clear();
    _deputyCtrl.clear();
    _phoneCtrl.clear();
    _classesCtrl.text = '3';
    _teachersCtrl.text = '4';
    _boysCtrl.text = '0';
    _girlsCtrl.text = '0';
    _hafizCtrl.text = '0';
    _latCtrl.clear();
    _lngCtrl.clear();
    _toolsNotesCtrl.clear();
    _problemsCtrl.clear();
    _buildingType = 'DUR';
    _urgencyLevel = 'NORMAL';
    _hasAccreditation = true;
    _hasWater = true;
    _hasElectricity = false;
    _toolsAvailable = [];
    _toolsMissing = [];
  }

  void _startEdit(Map<String, dynamic> s) {
    setState(() {
      _editingId = s['id']?.toString();
      _nameCtrl.text = (s['name'] ?? '').toString();
      _cityCtrl.text = (s['city'] ?? 'Maradi').toString();
      _villageCtrl.text = (s['village'] ?? '').toString();
      _mosqueCtrl.text = (s['mosqueName'] ?? '').toString();
      _directorCtrl.text = (s['directorName'] ?? '').toString();
      _deputyCtrl.text = (s['deputyDirectorName'] ?? '').toString();
      _phoneCtrl.text = (s['directorPhone'] ?? '').toString();
      _classesCtrl.text = _asInt(s['classroomsCount']).toString();
      _teachersCtrl.text = _asInt(s['teachersCount']).toString();
      _boysCtrl.text = _asInt(s['boysCount']).toString();
      _girlsCtrl.text = _asInt(s['girlsCount']).toString();
      _hafizCtrl.text = _asInt(s['hafizCount']).toString();
      _latCtrl.text = s['latitude'] != null ? s['latitude'].toString() : '';
      _lngCtrl.text = s['longitude'] != null ? s['longitude'].toString() : '';
      _toolsNotesCtrl.text = (s['toolsNotes'] ?? '').toString();
      _problemsCtrl.text = (s['problems'] ?? '').toString();
      _buildingType = (s['buildingType'] ?? 'DUR').toString();
      _urgencyLevel = (s['urgencyLevel'] ?? 'NORMAL').toString();
      _hasAccreditation = s['hasAccreditation'] == true;
      _hasWater = s['hasWater'] == true;
      _hasElectricity = s['hasElectricity'] == true;
      _toolsAvailable = _asStringList(s['toolsAvailable']);
      _toolsMissing = _asStringList(s['toolsMissing']);
      _showForm = true;
    });
  }

  Future<void> _submitSchool() async {
    final name = _nameCtrl.text.trim();
    if (name.isEmpty) return;

    setState(() => _submitting = true);
    final isEdit = _editingId != null && _editingId!.isNotEmpty;
    final boys = _asInt(_boysCtrl.text);
    final girls = _asInt(_girlsCtrl.text);

    final payload = <String, dynamic>{
      'name': name,
      'city': _cityCtrl.text.trim().isEmpty ? 'Maradi' : _cityCtrl.text.trim(),
      'village': _villageCtrl.text.trim(),
      'mosqueName': _mosqueCtrl.text.trim(),
      'buildingType': _buildingType,
      'hasAccreditation': _hasAccreditation,
      'directorName': _directorCtrl.text.trim(),
      'deputyDirectorName': _deputyCtrl.text.trim(),
      'directorPhone': _phoneCtrl.text.trim(),
      'classroomsCount': _asInt(_classesCtrl.text),
      'teachersCount': _asInt(_teachersCtrl.text),
      'boysCount': boys,
      'girlsCount': girls,
      'studentsCount': boys + girls,
      'hafizCount': _asInt(_hafizCtrl.text),
      'toolsAvailable': _toolsAvailable,
      'toolsMissing': _toolsMissing,
      'toolsNotes': _toolsNotesCtrl.text.trim(),
      'hasWater': _hasWater,
      'hasElectricity': _hasElectricity,
      'problems': _problemsCtrl.text.trim(),
      'urgencyLevel': _urgencyLevel,
    };
    if (isEdit) payload['id'] = _editingId;
    if (_latCtrl.text.trim().isNotEmpty) {
      payload['latitude'] = double.tryParse(_latCtrl.text.trim());
    }
    if (_lngCtrl.text.trim().isNotEmpty) {
      payload['longitude'] = double.tryParse(_lngCtrl.text.trim());
    }

    bool synced = false;
    try {
      final uri = Uri.parse('${AppConfig.apiBaseUrl}/api/quran/schools');
      final headers = {
        'Authorization': 'Bearer $_token',
        'Content-Type': 'application/json',
      };
      final res = isEdit
          ? await http.patch(uri, headers: headers, body: jsonEncode(payload)).timeout(const Duration(seconds: 12))
          : await http.post(uri, headers: headers, body: jsonEncode(payload)).timeout(const Duration(seconds: 12));
      if (res.statusCode == 200 || res.statusCode == 201) {
        synced = true;
      }
    } catch (_) {
      synced = false;
    }

    if (!synced) {
      final box = Hive.box(OfflineSyncEngine.cacheBoxName);
      final localItem = Map<String, dynamic>.from(payload);
      localItem['id'] = _editingId ?? 'local_${DateTime.now().millisecondsSinceEpoch}';
      final list = List<Map<String, dynamic>>.from(_schools);
      final idx = list.indexWhere((e) => e['id'] == localItem['id']);
      if (idx >= 0) {
        list[idx] = localItem;
      } else {
        list.insert(0, localItem);
      }
      await box.put(_cacheKey, list);
      if (mounted) setState(() => _schools = list);
    } else {
      await _loadSchools();
    }

    _resetForm();
    if (mounted) {
      setState(() {
        _submitting = false;
        _showForm = false;
      });
      _snack(
        synced
            ? (isEdit ? _t('updatedSuccess') : _t('savedOnline'))
            : _t('savedOfflinePending'),
        synced ? ManaraColors.emerald : const Color(0xFFD97706),
      );
    }
  }

  Future<void> _deleteSchool(Map<String, dynamic> s) async {
    final id = (s['id'] ?? '').toString();
    if (id.isEmpty) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: ManaraColors.surface,
        title: Text(_t('confirmDeleteTitle'), style: const TextStyle(color: Colors.white)),
        content: Text(_t('confirmDeleteMsg'), style: const TextStyle(color: Colors.white70)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(_t('cancel'))),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFFF43F5E)),
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(_t('deleteAction')),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    try {
      final res = await http
          .delete(
            Uri.parse('${AppConfig.apiBaseUrl}/api/quran/schools?id=${Uri.encodeComponent(id)}'),
            headers: {'Authorization': 'Bearer $_token'},
          )
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200) {
        await _loadSchools();
        _snack(_t('deletedSuccess'), ManaraColors.emerald);
        return;
      }
    } catch (_) {
      // Remove locally if offline
    }
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);
    final list = List<Map<String, dynamic>>.from(_schools)..removeWhere((e) => e['id'] == id);
    await box.put(_cacheKey, list);
    if (mounted) setState(() => _schools = list);
  }

  List<Map<String, dynamic>> get _filteredSchools {
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return _schools;
    return _schools.where((s) {
      final hay = '${s['name']} ${s['city']} ${s['village']} ${s['directorName']} ${s['problems']}'
          .toLowerCase();
      return hay.contains(q);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        // 2-Segment Top Switcher (Quranic Schools vs Daily Recitation)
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
              _subBtn('schools', _t('tabQuranSchools'), Icons.school_rounded, ManaraColors.teal),
              _subBtn('recitation', _t('tabDailyRecitation'), Icons.menu_book_rounded, ManaraColors.emeraldBright),
            ],
          ),
        ),
        Expanded(
          child: _subTab == 'schools' ? _buildSchoolsTab() : _buildRecitationTab(),
        ),
      ],
    );
  }

  Widget _subBtn(String id, String label, IconData icon, Color color) {
    final active = _subTab == id;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _subTab = id),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(
            color: active ? color : Colors.transparent,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 16, color: active ? Colors.black : color),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12,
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

  Widget _buildSchoolsTab() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator(color: ManaraColors.teal));
    }

    int totalStudents = 0;
    int totalClasses = 0;
    int urgentCount = 0;
    for (final s in _schools) {
      totalStudents += _asInt(s['studentsCount']);
      totalClasses += _asInt(s['classroomsCount']);
      final urg = (s['urgencyLevel'] ?? 'NORMAL').toString();
      if (urg == 'HIGH' || urg == 'CRITICAL') urgentCount++;
    }

    final list = _filteredSchools;

    return RefreshIndicator(
      color: ManaraColors.teal,
      onRefresh: _loadSchools,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
        children: [
          Row(
            children: [
              _kpiBox(_t('tabQuranSchools'), '${_schools.length}', ManaraColors.teal),
              const SizedBox(width: 8),
              _kpiBox(_t('students2026'), '$totalStudents', ManaraColors.sky),
              const SizedBox(width: 8),
              _kpiBox(_t('classroomsLabel'), '$totalClasses', ManaraColors.emeraldBright),
              const SizedBox(width: 8),
              _kpiBox('⚠', '$urgentCount', const Color(0xFFFB7185)),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextField(
                  onChanged: (v) => setState(() => _searchQuery = v),
                  style: const TextStyle(color: Colors.white, fontSize: 13),
                  decoration: manaraFieldDecoration(_t('searchHint'), icon: Icons.search_rounded),
                ),
              ),
              const SizedBox(width: 8),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: _showForm ? const Color(0xFF334155) : ManaraColors.teal,
                  foregroundColor: _showForm ? Colors.white : Colors.black,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                onPressed: () {
                  setState(() {
                    if (_showForm) {
                      _resetForm();
                      _showForm = false;
                    } else {
                      _resetForm();
                      _showForm = true;
                    }
                  });
                },
                icon: Icon(_showForm ? Icons.list_rounded : Icons.add_rounded, size: 18),
                label: Text(
                  _showForm ? _t('viewSchoolsBtn') : _t('addSchoolBtn'),
                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (_showForm)
            _buildSchoolForm()
          else if (list.isEmpty)
            Container(
              padding: const EdgeInsets.all(28),
              decoration: BoxDecoration(
                color: ManaraColors.surface,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Column(
                children: [
                  const Icon(Icons.school_outlined, size: 42, color: Colors.white38),
                  const SizedBox(height: 10),
                  Text(
                    _t('noSchoolsYet'),
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
                  ),
                ],
              ),
            )
          else
            ...list.map(_buildSchoolCard),
        ],
      ),
    );
  }

  Widget _kpiBox(String label, String val, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: color.withValues(alpha: 0.28)),
        ),
        child: Column(
          children: [
            Text(
              val,
              style: TextStyle(color: color, fontSize: 16, fontWeight: FontWeight.w900),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 9.5, fontWeight: FontWeight.w600),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSchoolForm() {
    return ManaraFormCard(
      title: _editingId != null ? '${_t('editAction')} • ${_t('tabQuranSchools')}' : _t('addSchoolBtn'),
      icon: Icons.school_rounded,
      accentColor: ManaraColors.teal,
      children: [
        TextField(
          controller: _nameCtrl,
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration('${_t('schoolNameLabel')} *', icon: Icons.school_outlined),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _cityCtrl,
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
        TextField(
          controller: _mosqueCtrl,
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration(_t('navMosques'), icon: Icons.mosque_outlined),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _directorCtrl,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('directorNameLabel')),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: TextField(
                controller: _deputyCtrl,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('deputyDirectorLabel')),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _phoneCtrl,
          keyboardType: TextInputType.phone,
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration(_t('directorPhoneLabel'), icon: Icons.phone_outlined),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _classesCtrl,
                keyboardType: TextInputType.number,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('classroomsLabel')),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: TextField(
                controller: _teachersCtrl,
                keyboardType: TextInputType.number,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('teachersLabel')),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: TextField(
                controller: _hafizCtrl,
                keyboardType: TextInputType.number,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('hafizLabel')),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _boysCtrl,
                keyboardType: TextInputType.number,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('boysLabel')),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: TextField(
                controller: _girlsCtrl,
                keyboardType: TextInputType.number,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('girlsLabel')),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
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
        const SizedBox(height: 12),
        Text(
          _t('toolsAvailableLabel'),
          style: const TextStyle(color: ManaraColors.emeraldBright, fontSize: 12, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: _availablePresets.map((tool) {
            final active = _toolsAvailable.contains(tool);
            return FilterChip(
              label: Text(tool, style: const TextStyle(fontSize: 11)),
              selected: active,
              selectedColor: ManaraColors.emerald.withValues(alpha: 0.28),
              checkmarkColor: ManaraColors.emeraldBright,
              onSelected: (v) {
                setState(() {
                  if (v) {
                    _toolsAvailable.add(tool);
                  } else {
                    _toolsAvailable.remove(tool);
                  }
                });
              },
            );
          }).toList(),
        ),
        const SizedBox(height: 12),
        Text(
          _t('toolsMissingLabel'),
          style: const TextStyle(color: Color(0xFFFBBF24), fontSize: 12, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: _missingPresets.map((tool) {
            final active = _toolsMissing.contains(tool);
            return FilterChip(
              label: Text(tool, style: const TextStyle(fontSize: 11)),
              selected: active,
              selectedColor: const Color(0xFFFBBF24).withValues(alpha: 0.25),
              checkmarkColor: const Color(0xFFFBBF24),
              onSelected: (v) {
                setState(() {
                  if (v) {
                    _toolsMissing.add(tool);
                  } else {
                    _toolsMissing.remove(tool);
                  }
                });
              },
            );
          }).toList(),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _toolsNotesCtrl,
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration(_t('notesLabel')),
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: [
            ('DUR', 'بناء صلب'),
            ('SEMI_DUR', 'نصف صلب'),
            ('BANCO', 'طين'),
            ('HANGAR', 'عريش / صاج'),
          ].map((b) {
            final active = _buildingType == b.$1;
            return ChoiceChip(
              label: Text(b.$2, style: const TextStyle(fontSize: 11)),
              selected: active,
              selectedColor: ManaraColors.teal.withValues(alpha: 0.25),
              onSelected: (_) => setState(() => _buildingType = b.$1),
            );
          }).toList(),
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 8,
          children: [
            FilterChip(
              label: const Text('مرخصة', style: TextStyle(fontSize: 11)),
              selected: _hasAccreditation,
              selectedColor: ManaraColors.emerald.withValues(alpha: 0.25),
              onSelected: (v) => setState(() => _hasAccreditation = v),
            ),
            FilterChip(
              label: const Text('مياه', style: TextStyle(fontSize: 11)),
              selected: _hasWater,
              selectedColor: ManaraColors.sky.withValues(alpha: 0.25),
              onSelected: (v) => setState(() => _hasWater = v),
            ),
            FilterChip(
              label: const Text('كهرباء / شمسية', style: TextStyle(fontSize: 11)),
              selected: _hasElectricity,
              selectedColor: const Color(0xFFFBBF24).withValues(alpha: 0.25),
              onSelected: (v) => setState(() => _hasElectricity = v),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Text(
          _t('urgencyLabel'),
          style: const TextStyle(color: Color(0xFFFB7185), fontSize: 12, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 8,
          children: [
            ('NORMAL', _t('urgencyNormal'), ManaraColors.teal),
            ('HIGH', _t('urgencyHigh'), const Color(0xFFFBBF24)),
            ('CRITICAL', _t('urgencyCritical'), const Color(0xFFF43F5E)),
          ].map((u) {
            final active = _urgencyLevel == u.$1;
            return ChoiceChip(
              label: Text(u.$2, style: const TextStyle(fontSize: 11.5)),
              selected: active,
              selectedColor: u.$3.withValues(alpha: 0.28),
              onSelected: (_) => setState(() => _urgencyLevel = u.$1),
            );
          }).toList(),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _problemsCtrl,
          maxLines: 3,
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration(_t('problemsLabel'), icon: Icons.warning_amber_rounded),
        ),
        const SizedBox(height: 16),
        FilledButton.icon(
          style: FilledButton.styleFrom(
            backgroundColor: ManaraColors.teal,
            foregroundColor: Colors.black,
            minimumSize: const Size.fromHeight(50),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
          onPressed: _submitting ? null : _submitSchool,
          icon: _submitting
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black),
                )
              : const Icon(Icons.cloud_upload_rounded),
          label: Text(
            _editingId != null ? _t('save') : _t('saveAndSync'),
            style: const TextStyle(fontWeight: FontWeight.w900),
          ),
        ),
      ],
    );
  }

  Widget _buildSchoolCard(Map<String, dynamic> s) {
    final classes = _asInt(s['classroomsCount']);
    final students = _asInt(s['studentsCount']);
    final teachers = _asInt(s['teachersCount']);
    final hafiz = _asInt(s['hafizCount']);
    final boys = _asInt(s['boysCount']);
    final girls = _asInt(s['girlsCount']);
    final ratio = classes > 0 ? (students / classes).round() : 0;
    final overcrowded = ratio > 40;
    final urgency = (s['urgencyLevel'] ?? 'NORMAL').toString();
    final available = _asStringList(s['toolsAvailable']);
    final missing = _asStringList(s['toolsMissing']);
    final problems = (s['problems'] ?? '').toString();
    final hasGps = s['latitude'] != null && s['longitude'] != null;

    final borderColor = urgency == 'CRITICAL'
        ? const Color(0xFFF43F5E).withValues(alpha: 0.5)
        : urgency == 'HIGH'
            ? const Color(0xFFFBBF24).withValues(alpha: 0.4)
            : ManaraColors.teal.withValues(alpha: 0.28);

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: ManaraColors.surface,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: borderColor, width: 1.2),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: ManaraColors.teal.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(11),
                ),
                child: const Icon(Icons.school_rounded, color: ManaraColors.teal, size: 20),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      (s['name'] ?? '').toString(),
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w900,
                        fontSize: 15,
                      ),
                    ),
                    Text(
                      [s['city'], s['village']]
                          .where((e) => e != null && e.toString().trim().isNotEmpty)
                          .join(' — '),
                      style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11.5),
                    ),
                  ],
                ),
              ),
              IconButton(
                icon: const Icon(Icons.edit_outlined, size: 19, color: ManaraColors.teal),
                onPressed: () => _startEdit(s),
              ),
              IconButton(
                icon: const Icon(Icons.delete_outline_rounded, size: 19, color: Color(0xFFFB7185)),
                onPressed: () => _deleteSchool(s),
              ),
            ],
          ),
          if (overcrowded) ...[
            const SizedBox(height: 6),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: const Color(0xFFF43F5E).withValues(alpha: 0.16),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                '⚠ ${_t('overcrowdedAlert')} ($ratio / فصل)',
                style: const TextStyle(
                  color: Color(0xFFFDA4AF),
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
          ],
          const SizedBox(height: 10),
          Row(
            children: [
              _miniInfo(_t('directorNameLabel'), (s['directorName'] ?? '—').toString(), ManaraColors.teal),
              const SizedBox(width: 8),
              _miniInfo(_t('deputyDirectorLabel'), (s['deputyDirectorName'] ?? '—').toString(), ManaraColors.emeraldBright),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              _miniStat(_t('classroomsLabel'), '$classes', ManaraColors.teal),
              const SizedBox(width: 6),
              _miniStat('${_t('students2026')} (♂$boys/♀$girls)', '$students', ManaraColors.sky),
              const SizedBox(width: 6),
              _miniStat(_t('teachersLabel'), '$teachers', ManaraColors.emeraldBright),
              const SizedBox(width: 6),
              _miniStat(_t('hafizLabel'), '$hafiz', const Color(0xFFFBBF24)),
            ],
          ),
          if (available.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              _t('toolsAvailableLabel'),
              style: const TextStyle(color: ManaraColors.emeraldBright, fontSize: 10.5, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 4),
            Wrap(
              spacing: 5,
              runSpacing: 5,
              children: available
                  .map((t) => _tagPill(t, ManaraColors.emeraldBright))
                  .toList(),
            ),
          ],
          if (missing.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              _t('toolsMissingLabel'),
              style: const TextStyle(color: Color(0xFFFBBF24), fontSize: 10.5, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 4),
            Wrap(
              spacing: 5,
              runSpacing: 5,
              children: missing.map((t) => _tagPill(t, const Color(0xFFFBBF24))).toList(),
            ),
          ],
          if (problems.isNotEmpty) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFF43F5E).withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFF43F5E).withValues(alpha: 0.3)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _t('problemsLabel'),
                    style: const TextStyle(
                      color: Color(0xFFFDA4AF),
                      fontSize: 10.5,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    problems,
                    style: const TextStyle(color: Colors.white, fontSize: 12),
                  ),
                ],
              ),
            ),
          ],
          if (hasGps) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                const Icon(Icons.location_on_rounded, size: 14, color: ManaraColors.teal),
                const SizedBox(width: 5),
                Text(
                  'GPS: ${s['latitude']}, ${s['longitude']}',
                  style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _miniInfo(String label, String value, Color accent) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(
          color: ManaraColors.bgPrimary,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: TextStyle(color: accent, fontSize: 10, fontWeight: FontWeight.w700)),
            const SizedBox(height: 2),
            Text(
              value.isNotEmpty ? value : '—',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700),
            ),
          ],
        ),
      ),
    );
  }

  Widget _miniStat(String label, String val, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 7),
        decoration: BoxDecoration(
          color: ManaraColors.bgPrimary,
          borderRadius: BorderRadius.circular(11),
        ),
        child: Column(
          children: [
            Text(val, style: TextStyle(color: color, fontSize: 14, fontWeight: FontWeight.w900)),
            const SizedBox(height: 2),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 9),
            ),
          ],
        ),
      ),
    );
  }

  Widget _tagPill(String text, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        text,
        style: TextStyle(color: color, fontSize: 10.5, fontWeight: FontWeight.w700),
      ),
    );
  }

  Widget _buildRecitationTab() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: ManaraFormCard(
        title: _t('recordAttendance'),
        icon: Icons.menu_book_rounded,
        accentColor: const Color(0xFF2DD4BF),
        children: [
          TextField(
            controller: widget.studentController,
            style: const TextStyle(color: Colors.white),
            decoration: manaraFieldDecoration(_t('studentName'), icon: Icons.person_outline),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: widget.surahController,
            style: const TextStyle(color: Colors.white),
            decoration: manaraFieldDecoration(_t('surahName'), icon: Icons.menu_book_outlined),
          ),
          const SizedBox(height: 16),
          FilledButton.icon(
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFF0D9488),
              foregroundColor: Colors.white,
              minimumSize: const Size.fromHeight(50),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            ),
            onPressed: widget.onSave,
            icon: const Icon(Icons.cloud_upload_rounded),
            label: Text(_t('saveAndSync'), style: const TextStyle(fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
  }
}
