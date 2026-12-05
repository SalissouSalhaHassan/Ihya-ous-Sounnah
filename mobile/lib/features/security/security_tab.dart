import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/app_translations.dart';
import '../../core/auth_http.dart';
import '../../core/offline_sync_engine.dart';
import '../shared/manara_widgets.dart';

class SecurityTab extends StatefulWidget {
  final String locale;
  final Map<String, dynamic> session;
  final Widget syncBanner;
  final TextEditingController plateController;
  final VoidCallback onSave;
  final int reloadTick;
  final VoidCallback? onSessionExpired;

  const SecurityTab({
    super.key,
    required this.locale,
    required this.session,
    required this.syncBanner,
    required this.plateController,
    required this.onSave,
    this.reloadTick = 0,
    this.onSessionExpired,
  });

  @override
  State<SecurityTab> createState() => _SecurityTabState();
}

class _SecurityTabState extends State<SecurityTab> {
  static const String _cacheKey = 'cached_security_officers_v1';
  static const List<String> _bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  String _subTab = 'officers'; // 'officers' | 'parking'
  bool _showForm = false;
  String? _editingId;
  bool _loading = true;
  bool _submitting = false;
  bool _isAdmin = false;
  bool _sessionExpired = false;
  String? _syncError;
  String? _userVillage;
  String _searchQuery = '';
  String _scopeFilter = 'ALL';
  List<Map<String, dynamic>> _officers = [];

  // Officer Form Controllers
  final _nameCtrl = TextEditingController();
  final _roleCtrl = TextEditingController(text: 'رجل أمن وحراسة (AGAJI)');
  final _cniCtrl = TextEditingController();
  final _badgeCtrl = TextEditingController();
  final _birthDateCtrl = TextEditingController();
  final _birthPlaceCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _emergencyCtrl = TextEditingController();
  final _cityCtrl = TextEditingController(text: 'Maradi');
  final _villageCtrl = TextEditingController();
  final _mosqueCtrl = TextEditingController();
  final _joinDateCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();

  String _photoData = '';
  String _bloodGroup = 'O+';
  String _shift = 'DAY';
  String _status = 'ACTIVE';

  String _t(String key) => AppTranslations.get(key, widget.locale);

  @override
  void initState() {
    super.initState();
    _isAdmin = (widget.session['role']?.toString().toUpperCase() ?? '') == 'ADMIN';
    _loadOfficers();
  }

  @override
  void didUpdateWidget(covariant SecurityTab oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.reloadTick != oldWidget.reloadTick) {
      _loadOfficers();
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _roleCtrl.dispose();
    _cniCtrl.dispose();
    _badgeCtrl.dispose();
    _birthDateCtrl.dispose();
    _birthPlaceCtrl.dispose();
    _phoneCtrl.dispose();
    _emergencyCtrl.dispose();
    _cityCtrl.dispose();
    _villageCtrl.dispose();
    _mosqueCtrl.dispose();
    _joinDateCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadOfficers() async {
    setState(() {
      _loading = true;
      _syncError = null;
      _sessionExpired = false;
    });
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);

    try {
      final res = await ManaraAuthHttp.get('/api/security/officers');
      if (res.statusCode == 200) {
        final data = jsonDecode(res.body) as Map<String, dynamic>;
        final raw = (data['officers'] as List?) ?? [];
        final parsed = raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        await box.put(_cacheKey, parsed);
        if (mounted) {
          setState(() {
            _isAdmin = data['isAdmin'] == true;
            _userVillage = data['village']?.toString();
            _officers = parsed;
            _loading = false;
            _sessionExpired = false;
            _syncError = null;
            if (!_isAdmin && _userVillage != null && _userVillage!.isNotEmpty) {
              _villageCtrl.text = _userVillage!;
            }
          });
        }
        return;
      } else if (res.statusCode == 401) {
        _sessionExpired = true;
        _syncError = _t('sessionExpired');
      } else {
        _syncError = 'HTTP ${res.statusCode}';
      }
    } catch (_) {
      _syncError = _t('syncFailed');
    }

    final cached = (box.get(_cacheKey) as List?) ?? [];
    final parsedCached = cached.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    if (mounted) {
      setState(() {
        _officers = parsedCached;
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
    _roleCtrl.text = 'رجل أمن وحراسة (AGAJI)';
    _cniCtrl.clear();
    _badgeCtrl.clear();
    _birthDateCtrl.clear();
    _birthPlaceCtrl.clear();
    _phoneCtrl.clear();
    _emergencyCtrl.clear();
    _cityCtrl.text = 'Maradi';
    _villageCtrl.text = (!_isAdmin && _userVillage != null) ? _userVillage! : '';
    _mosqueCtrl.clear();
    _joinDateCtrl.clear();
    _notesCtrl.clear();
    _photoData = '';
    _bloodGroup = 'O+';
    _shift = 'DAY';
    _status = 'ACTIVE';
  }

  void _startEdit(Map<String, dynamic> o) {
    setState(() {
      _editingId = o['id']?.toString();
      _nameCtrl.text = (o['fullName'] ?? '').toString();
      _roleCtrl.text = (o['roleTitle'] ?? '').toString();
      _cniCtrl.text = (o['nationalId'] ?? '').toString();
      _badgeCtrl.text = (o['badgeNumber'] ?? '').toString();
      _birthDateCtrl.text = (o['birthDate'] ?? '').toString();
      _birthPlaceCtrl.text = (o['birthPlace'] ?? '').toString();
      _phoneCtrl.text = (o['phone'] ?? '').toString();
      _emergencyCtrl.text = (o['emergencyPhone'] ?? '').toString();
      _cityCtrl.text = (o['city'] ?? 'Maradi').toString();
      _villageCtrl.text = (o['village'] ?? '').toString();
      _mosqueCtrl.text = (o['assignedMosque'] ?? '').toString();
      _joinDateCtrl.text = (o['joinDate'] ?? '').toString();
      _notesCtrl.text = (o['notes'] ?? '').toString();
      _photoData = (o['photoData'] ?? '').toString();
      _bloodGroup = _bloodGroups.contains(o['bloodGroup']) ? o['bloodGroup'].toString() : 'O+';
      _shift = (o['shift'] ?? 'DAY').toString();
      _status = (o['status'] ?? 'ACTIVE').toString();
      _showForm = true;
    });
  }

  Future<void> _pickPhoto(ImageSource source) async {
    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: source,
        maxWidth: 420,
        maxHeight: 540,
        imageQuality: 78,
      );
      if (picked == null) return;
      final bytes = await picked.readAsBytes();
      final b64 = base64Encode(bytes);
      if (mounted) {
        setState(() => _photoData = 'data:image/jpeg;base64,$b64');
      }
    } catch (_) {
      _snack('تعذر التقاط أو اختيار الصورة', const Color(0xFFD97706));
    }
  }

  Widget _buildPhotoWidget(String data, {double width = 60, double height = 74, double radius = 14}) {
    Uint8List? memBytes;
    if (data.startsWith('data:image')) {
      final comma = data.indexOf(',');
      if (comma > 0) {
        try {
          memBytes = base64Decode(data.substring(comma + 1));
        } catch (_) {
          memBytes = null;
        }
      }
    }

    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: ManaraColors.bgPrimary,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: ManaraColors.sky.withValues(alpha: 0.35)),
      ),
      clipBehavior: Clip.antiAlias,
      child: memBytes != null
          ? Image.memory(memBytes, fit: BoxFit.cover)
          : data.startsWith('http')
              ? Image.network(
                  data,
                  fit: BoxFit.cover,
                  errorBuilder: (_, _, _) => const Icon(Icons.shield_rounded, color: ManaraColors.sky),
                )
              : const Icon(Icons.shield_rounded, color: ManaraColors.sky, size: 28),
    );
  }

  Future<void> _submitOfficer() async {
    final name = _nameCtrl.text.trim();
    if (name.isEmpty) return;

    setState(() => _submitting = true);
    final isEdit = _editingId != null && _editingId!.isNotEmpty;
    final effectiveVillage =
        (!_isAdmin && _userVillage != null && _userVillage!.isNotEmpty)
            ? _userVillage!
            : _villageCtrl.text.trim();

    final payload = <String, dynamic>{
      'fullName': name,
      'photoData': _photoData,
      'roleTitle': _roleCtrl.text.trim(),
      'nationalId': _cniCtrl.text.trim(),
      'badgeNumber': _badgeCtrl.text.trim(),
      'birthDate': _birthDateCtrl.text.trim(),
      'birthPlace': _birthPlaceCtrl.text.trim(),
      'bloodGroup': _bloodGroup,
      'phone': _phoneCtrl.text.trim(),
      'emergencyPhone': _emergencyCtrl.text.trim(),
      'city': _cityCtrl.text.trim().isEmpty ? 'Maradi' : _cityCtrl.text.trim(),
      'village': effectiveVillage,
      'assignedMosque': _mosqueCtrl.text.trim(),
      'shift': _shift,
      'joinDate': _joinDateCtrl.text.trim(),
      'status': _status,
      'notes': _notesCtrl.text.trim(),
    };
    if (isEdit) payload['id'] = _editingId;

    bool synced = false;
    bool expired = false;
    try {
      final res = isEdit
          ? await ManaraAuthHttp.patch('/api/security/officers', payload)
          : await ManaraAuthHttp.post('/api/security/officers', payload);
      if (res.statusCode == 200 || res.statusCode == 201) {
        synced = true;
      } else if (res.statusCode == 401) {
        expired = true;
      }
    } catch (_) {
      synced = false;
    }

    if (expired) {
      if (mounted) {
        setState(() {
          _submitting = false;
          _sessionExpired = true;
        });
        _snack(_t('sessionExpired'), const Color(0xFFDC2626));
        widget.onSessionExpired?.call();
      }
      return;
    }

    if (!synced) {
      final box = Hive.box(OfflineSyncEngine.cacheBoxName);
      final localItem = Map<String, dynamic>.from(payload);
      localItem['id'] = _editingId ?? 'local_${DateTime.now().millisecondsSinceEpoch}';
      if ((localItem['badgeNumber'] ?? '').toString().isEmpty) {
        localItem['badgeNumber'] =
            'AGAJI-${DateTime.now().millisecondsSinceEpoch.toString().substring(8)}';
      }
      final list = List<Map<String, dynamic>>.from(_officers);
      final idx = list.indexWhere((e) => e['id'] == localItem['id']);
      if (idx >= 0) {
        list[idx] = localItem;
      } else {
        list.insert(0, localItem);
      }
      await box.put(_cacheKey, list);
      if (mounted) setState(() => _officers = list);
    } else {
      await _loadOfficers();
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

  Future<void> _deleteOfficer(Map<String, dynamic> o) async {
    final id = (o['id'] ?? '').toString();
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
      final res = await ManaraAuthHttp.delete(
        '/api/security/officers?id=${Uri.encodeComponent(id)}',
      );
      if (res.statusCode == 200) {
        await _loadOfficers();
        _snack(_t('deletedSuccess'), ManaraColors.emerald);
        return;
      } else if (res.statusCode == 401) {
        _snack(_t('sessionExpired'), const Color(0xFFDC2626));
        widget.onSessionExpired?.call();
        return;
      }
    } catch (_) {
      // Remove locally if offline
    }
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);
    final list = List<Map<String, dynamic>>.from(_officers)..removeWhere((e) => e['id'] == id);
    await box.put(_cacheKey, list);
    if (mounted) setState(() => _officers = list);
  }

  void _openOfficialDossier(Map<String, dynamic> o) {
    final fullName = (o['fullName'] ?? '').toString();
    final badge = (o['badgeNumber'] ?? '').toString();
    final role = (o['roleTitle'] ?? '').toString();
    final cni = (o['nationalId'] ?? '—').toString();
    final birthDate = (o['birthDate'] ?? '—').toString();
    final birthPlace = (o['birthPlace'] ?? '').toString();
    final blood = (o['bloodGroup'] ?? '—').toString();
    final phone = (o['phone'] ?? '—').toString();
    final emergency = (o['emergencyPhone'] ?? '—').toString();
    final city = (o['city'] ?? '').toString();
    final village = (o['village'] ?? '').toString();
    final mosque = (o['assignedMosque'] ?? '—').toString();
    final shift = (o['shift'] ?? 'DAY').toString();
    final joinDate = (o['joinDate'] ?? '—').toString();
    final notes = (o['notes'] ?? '').toString();
    final photo = (o['photoData'] ?? '').toString();

    final summaryText = '''
=== ${_t('dossierTitle')} ===
Ihya'ous Sounnah — AGAJI
${_t('badgeNumberLabel')}: $badge
${_t('officerNameLabel')}: $fullName
${_t('officerRoleLabel')}: $role
${_t('nationalIdLabel')}: $cni
${_t('birthDateLabel')}: $birthDate ${birthPlace.isNotEmpty ? "($birthPlace)" : ""}
${_t('bloodGroupLabel')}: $blood
${_t('guardPhoneLabel')}: $phone
${_t('emergencyPhoneLabel')}: $emergency
${_t('mosqueCity')} / ${_t('sectionNameLabel')}: $city ${village.isNotEmpty ? "— $village" : ""}
${_t('assignedMosqueLabel')}: $mosque
Shift: $shift | Join: $joinDate
${notes.isNotEmpty ? "${_t('notesLabel')}: $notes" : ""}
''';

    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => Directionality(
          textDirection: widget.locale == 'ar' ? TextDirection.rtl : TextDirection.ltr,
          child: Scaffold(
            backgroundColor: const Color(0xFFF1F5F9),
            appBar: AppBar(
              backgroundColor: const Color(0xFF064E3B),
              foregroundColor: Colors.white,
              title: Text(
                _t('generateDossier'),
                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
              ),
              actions: [
                IconButton(
                  tooltip: _t('copyDossier'),
                  icon: const Icon(Icons.copy_rounded),
                  onPressed: () {
                    Clipboard.setData(ClipboardData(text: summaryText));
                    _snack(_t('dossierCopied'), ManaraColors.emerald);
                  },
                ),
              ],
            ),
            body: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(22),
                    border: Border.all(color: const Color(0xFF065F46), width: 1.5),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.08),
                        blurRadius: 16,
                        offset: const Offset(0, 6),
                      ),
                    ],
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // Official Association Header
                      Row(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: Image.asset(
                              'assets/images/logo.jpg',
                              width: 48,
                              height: 48,
                              fit: BoxFit.contain,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  "Ihya'ous Sounnah — AGAJI",
                                  style: TextStyle(
                                    color: Color(0xFF064E3B),
                                    fontWeight: FontWeight.w900,
                                    fontSize: 15,
                                  ),
                                ),
                                Text(
                                  _t('dossierTitle'),
                                  style: const TextStyle(
                                    color: Color(0xFF475569),
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const Divider(height: 22, color: Color(0xFFCBD5E1)),

                      // Officer Portrait + Identity Summary
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _buildPhotoWidget(photo, width: 92, height: 114, radius: 14),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFF065F46),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    badge,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w800,
                                      fontSize: 11.5,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  fullName,
                                  style: const TextStyle(
                                    color: Color(0xFF0F172A),
                                    fontWeight: FontWeight.w900,
                                    fontSize: 17,
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  role,
                                  style: const TextStyle(
                                    color: Color(0xFF047857),
                                    fontWeight: FontWeight.w700,
                                    fontSize: 12.5,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  '$city ${village.isNotEmpty ? "— $village" : ""}',
                                  style: const TextStyle(
                                    color: Color(0xFF334155),
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),

                      // Complete Personal & Jurisdiction Data Rows
                      _dossierRow(_t('nationalIdLabel'), cni),
                      _dossierRow(
                        _t('birthDateLabel'),
                        '$birthDate ${birthPlace.isNotEmpty ? "($birthPlace)" : ""}',
                      ),
                      _dossierRow(_t('bloodGroupLabel'), blood),
                      _dossierRow(_t('guardPhoneLabel'), phone),
                      _dossierRow(_t('emergencyPhoneLabel'), emergency),
                      _dossierRow(_t('assignedMosqueLabel'), mosque),
                      _dossierRow('Shift / Date', '$shift  •  $joinDate'),
                      if (notes.isNotEmpty) _dossierRow(_t('notesLabel'), notes),

                      const SizedBox(height: 18),
                      FilledButton.icon(
                        style: FilledButton.styleFrom(
                          backgroundColor: const Color(0xFF065F46),
                          foregroundColor: Colors.white,
                          minimumSize: const Size.fromHeight(48),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                        ),
                        onPressed: () {
                          Clipboard.setData(ClipboardData(text: summaryText));
                          _snack(_t('dossierCopied'), ManaraColors.emerald);
                        },
                        icon: const Icon(Icons.share_rounded, size: 18),
                        label: Text(
                          _t('copyDossier'),
                          style: const TextStyle(fontWeight: FontWeight.w800),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _dossierRow(String label, String value) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 10),
      margin: const EdgeInsets.only(bottom: 6),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '$label: ',
            style: const TextStyle(
              color: Color(0xFF64748B),
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
          Expanded(
            child: Text(
              value.trim().isEmpty ? '—' : value,
              style: const TextStyle(
                color: Color(0xFF0F172A),
                fontSize: 12.5,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
        ],
      ),
    );
  }

  List<String> get _scopeLocations {
    final set = <String>{};
    for (final o in _officers) {
      final loc = [o['city'], o['village']]
          .where((e) => e != null && e.toString().trim().isNotEmpty)
          .join(' — ');
      if (loc.isNotEmpty) set.add(loc);
    }
    return set.toList();
  }

  List<Map<String, dynamic>> get _filteredOfficers {
    final q = _searchQuery.trim().toLowerCase();
    return _officers.where((o) {
      final loc = [o['city'], o['village']]
          .where((e) => e != null && e.toString().trim().isNotEmpty)
          .join(' — ');
      if (_scopeFilter != 'ALL' && loc != _scopeFilter) return false;
      if (q.isEmpty) return true;
      final hay =
          '${o['fullName']} ${o['badgeNumber']} ${o['nationalId']} ${o['phone']} ${o['city']} ${o['village']} ${o['assignedMosque']}'
              .toLowerCase();
      return hay.contains(q);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        // Top 2-Tab Switcher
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
              _subBtn('officers', _t('tabSecurityOfficers'), Icons.shield_rounded, ManaraColors.sky),
              _subBtn('parking', _t('tabVehicleGate'), Icons.directions_car_rounded, const Color(0xFF60A5FA)),
            ],
          ),
        ),
        Expanded(
          child: _subTab == 'officers' ? _buildOfficersTab() : _buildParkingTab(),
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

  Widget _buildOfficersTab() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator(color: ManaraColors.sky));
    }

    final list = _filteredOfficers;
    final scopes = _scopeLocations;

    return RefreshIndicator(
      color: ManaraColors.sky,
      onRefresh: _loadOfficers,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
        children: [
          // City & Village Permissions Scope Banner + Refresh Action
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 8),
            decoration: BoxDecoration(
              color: ManaraColors.emerald.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: ManaraColors.emerald.withValues(alpha: 0.35)),
            ),
            child: Row(
              children: [
                Icon(
                  _isAdmin ? Icons.verified_user_rounded : Icons.lock_outline_rounded,
                  size: 17,
                  color: ManaraColors.emeraldBright,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    _isAdmin
                        ? _t('scopeAdmin')
                        : '${_t('scopeRestricted')} ${_userVillage ?? "—"}',
                    style: const TextStyle(
                      color: ManaraColors.emeraldBright,
                      fontSize: 11.5,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
                IconButton(
                  visualDensity: VisualDensity.compact,
                  tooltip: 'Refresh',
                  onPressed: _loadOfficers,
                  icon: const Icon(Icons.refresh_rounded, size: 19, color: ManaraColors.emeraldBright),
                ),
              ],
            ),
          ),
          if (_sessionExpired || _syncError != null) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: (_sessionExpired ? const Color(0xFFF43F5E) : const Color(0xFFF59E0B))
                    .withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: (_sessionExpired ? const Color(0xFFF43F5E) : const Color(0xFFF59E0B))
                      .withValues(alpha: 0.45),
                ),
              ),
              child: Row(
                children: [
                  Icon(
                    _sessionExpired ? Icons.lock_clock_rounded : Icons.cloud_off_rounded,
                    size: 18,
                    color: _sessionExpired ? const Color(0xFFFDA4AF) : const Color(0xFFFCD34D),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      _sessionExpired ? _t('sessionExpired') : (_syncError ?? ''),
                      style: TextStyle(
                        color: _sessionExpired ? const Color(0xFFFDA4AF) : const Color(0xFFFCD34D),
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  TextButton(
                    style: TextButton.styleFrom(
                      foregroundColor: Colors.white,
                      backgroundColor: _sessionExpired
                          ? const Color(0xFFE11D48)
                          : const Color(0xFFD97706),
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                    onPressed: _sessionExpired
                        ? () => widget.onSessionExpired?.call()
                        : _loadOfficers,
                    child: Text(
                      _sessionExpired ? _t('signIn') : _t('syncNow'),
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 10),

          // Search + Add Button Row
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
                  backgroundColor: _showForm ? const Color(0xFF334155) : ManaraColors.sky,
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
                icon: Icon(_showForm ? Icons.list_rounded : Icons.person_add_alt_1_rounded, size: 17),
                label: Text(
                  _showForm ? _t('viewOfficersBtn') : _t('addOfficerBtn'),
                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),

          // City/Village filter chips for ADMIN
          if (_isAdmin && !_showForm && scopes.isNotEmpty) ...[
            const SizedBox(height: 10),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  _scopeChip('ALL', 'الكل (${_officers.length})'),
                  ...scopes.map((sc) => _scopeChip(sc, sc)),
                ],
              ),
            ),
          ],

          const SizedBox(height: 12),

          if (_showForm)
            _buildOfficerForm()
          else if (list.isEmpty)
            Container(
              padding: const EdgeInsets.all(28),
              decoration: BoxDecoration(
                color: ManaraColors.surface,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Column(
                children: [
                  const Icon(Icons.shield_outlined, size: 42, color: Colors.white38),
                  const SizedBox(height: 10),
                  Text(
                    _t('noOfficersYet'),
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
                  ),
                ],
              ),
            )
          else
            ...list.map(_buildOfficerCard),
        ],
      ),
    );
  }

  Widget _scopeChip(String val, String label) {
    final active = _scopeFilter == val;
    return Padding(
      padding: const EdgeInsets.only(right: 6),
      child: ChoiceChip(
        label: Text(label, style: const TextStyle(fontSize: 11)),
        selected: active,
        selectedColor: ManaraColors.sky.withValues(alpha: 0.25),
        onSelected: (_) => setState(() => _scopeFilter = val),
      ),
    );
  }

  Widget _buildOfficerForm() {
    final villageLocked = !_isAdmin && _userVillage != null && _userVillage!.isNotEmpty;

    return ManaraFormCard(
      title: _editingId != null
          ? '${_t('editAction')} • ${_t('tabSecurityOfficers')}'
          : _t('addOfficerBtn'),
      icon: Icons.shield_rounded,
      accentColor: ManaraColors.sky,
      children: [
        // Portrait Photo Picker
        Row(
          children: [
            _buildPhotoWidget(_photoData, width: 72, height: 88, radius: 16),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: ManaraColors.sky,
                      side: BorderSide(color: ManaraColors.sky.withValues(alpha: 0.4)),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    onPressed: () => _pickPhoto(ImageSource.gallery),
                    icon: const Icon(Icons.photo_library_outlined, size: 17),
                    label: Text(_t('pickGallery'), style: const TextStyle(fontSize: 12)),
                  ),
                  const SizedBox(height: 6),
                  OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: ManaraColors.emeraldBright,
                      side: BorderSide(color: ManaraColors.emeraldBright.withValues(alpha: 0.4)),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    onPressed: () => _pickPhoto(ImageSource.camera),
                    icon: const Icon(Icons.camera_alt_outlined, size: 17),
                    label: Text(_t('pickCamera'), style: const TextStyle(fontSize: 12)),
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _nameCtrl,
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration('${_t('officerNameLabel')} *', icon: Icons.person_outline),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _roleCtrl,
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration(_t('officerRoleLabel'), icon: Icons.badge_outlined),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _cniCtrl,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('nationalIdLabel')),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: TextField(
                controller: _badgeCtrl,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('badgeNumberLabel')),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _birthDateCtrl,
                readOnly: true,
                style: const TextStyle(color: Colors.white),
                onTap: () async {
                  final picked = await showDatePicker(
                    context: context,
                    initialDate: DateTime(1995),
                    firstDate: DateTime(1950),
                    lastDate: DateTime.now(),
                  );
                  if (picked != null) {
                    _birthDateCtrl.text = picked.toIso8601String().split('T')[0];
                  }
                },
                decoration: manaraFieldDecoration(_t('birthDateLabel')),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: TextField(
                controller: _birthPlaceCtrl,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('birthPlaceLabel')),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('guardPhoneLabel')),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: TextField(
                controller: _emergencyCtrl,
                keyboardType: TextInputType.phone,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('emergencyPhoneLabel')),
              ),
            ),
          ],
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
                readOnly: villageLocked,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(
                  _t('sectionNameLabel'),
                  icon: villageLocked ? Icons.lock_outline : null,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _mosqueCtrl,
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration(_t('assignedMosqueLabel'), icon: Icons.mosque_outlined),
        ),
        const SizedBox(height: 10),
        Text(
          _t('bloodGroupLabel'),
          style: const TextStyle(color: Color(0xFFFB7185), fontSize: 12, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 6,
          children: _bloodGroups.map((bg) {
            return ChoiceChip(
              label: Text(bg, style: const TextStyle(fontSize: 11)),
              selected: _bloodGroup == bg,
              selectedColor: const Color(0xFFF43F5E).withValues(alpha: 0.25),
              onSelected: (_) => setState(() => _bloodGroup = bg),
            );
          }).toList(),
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          children: [
            ('DAY', _t('dayShiftLabel')),
            ('NIGHT', _t('nightShiftLabel')),
            ('ROTATING', '24h'),
          ].map((sh) {
            return ChoiceChip(
              label: Text(sh.$2, style: const TextStyle(fontSize: 11)),
              selected: _shift == sh.$1,
              selectedColor: ManaraColors.sky.withValues(alpha: 0.25),
              onSelected: (_) => setState(() => _shift = sh.$1),
            );
          }).toList(),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _joinDateCtrl,
          readOnly: true,
          style: const TextStyle(color: Colors.white),
          onTap: () async {
            final picked = await showDatePicker(
              context: context,
              initialDate: DateTime.now(),
              firstDate: DateTime(2000),
              lastDate: DateTime(2035),
            );
            if (picked != null) {
              _joinDateCtrl.text = picked.toIso8601String().split('T')[0];
            }
          },
          decoration: manaraFieldDecoration(
            widget.locale == 'ar'
                ? 'تاريخ الالتحاق بالخدمة'
                : widget.locale == 'ha'
                    ? 'Ranar shiga aiki'
                    : "Date d'adhésion",
            icon: Icons.calendar_today_outlined,
          ),
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          children: [
            ('ACTIVE', widget.locale == 'ar' ? 'في الخدمة' : widget.locale == 'ha' ? 'Yana aiki' : 'En service', ManaraColors.emerald),
            ('ON_LEAVE', widget.locale == 'ar' ? 'إجازة' : widget.locale == 'ha' ? 'Hutu' : 'En congé', const Color(0xFFF59E0B)),
            ('SUSPENDED', widget.locale == 'ar' ? 'موقوف' : widget.locale == 'ha' ? 'An dakatar' : 'Suspendu', const Color(0xFFF43F5E)),
          ].map((st) {
            return ChoiceChip(
              label: Text(st.$2, style: const TextStyle(fontSize: 11)),
              selected: _status == st.$1,
              selectedColor: st.$3.withValues(alpha: 0.25),
              onSelected: (_) => setState(() => _status = st.$1),
            );
          }).toList(),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _notesCtrl,
          maxLines: 2,
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration(_t('notesLabel')),
        ),
        const SizedBox(height: 16),
        FilledButton.icon(
          style: FilledButton.styleFrom(
            backgroundColor: ManaraColors.sky,
            foregroundColor: Colors.black,
            minimumSize: const Size.fromHeight(50),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
          onPressed: _submitting ? null : _submitOfficer,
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

  Widget _buildOfficerCard(Map<String, dynamic> o) {
    final fullName = (o['fullName'] ?? '').toString();
    final role = (o['roleTitle'] ?? '').toString();
    final badge = (o['badgeNumber'] ?? '').toString();
    final phone = (o['phone'] ?? '').toString();
    final blood = (o['bloodGroup'] ?? '').toString();
    final cni = (o['nationalId'] ?? '').toString();
    final loc = [o['city'], o['village']]
        .where((e) => e != null && e.toString().trim().isNotEmpty)
        .join(' — ');
    final photo = (o['photoData'] ?? '').toString();

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: ManaraColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: ManaraColors.sky.withValues(alpha: 0.28)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildPhotoWidget(photo, width: 58, height: 72, radius: 13),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: ManaraColors.emerald.withValues(alpha: 0.16),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            badge,
                            style: const TextStyle(
                              color: ManaraColors.emeraldBright,
                              fontSize: 10.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        if (blood.isNotEmpty) ...[
                          const SizedBox(width: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF43F5E).withValues(alpha: 0.16),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Text(
                              blood,
                              style: const TextStyle(
                                color: Color(0xFFFDA4AF),
                                fontSize: 10.5,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 5),
                    Text(
                      fullName,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w900,
                        fontSize: 15,
                      ),
                    ),
                    Text(
                      role,
                      style: const TextStyle(color: ManaraColors.sky, fontSize: 11.5, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '$loc ${phone.isNotEmpty ? "• $phone" : ""}',
                      style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11.5),
                    ),
                    if (cni.isNotEmpty)
                      Text(
                        'CNI: $cni',
                        style: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                      ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: ManaraColors.emerald,
                    foregroundColor: Colors.black,
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: () => _openOfficialDossier(o),
                  icon: const Icon(Icons.badge_rounded, size: 17),
                  label: Text(
                    _t('generateDossier'),
                    style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12),
                  ),
                ),
              ),
              const SizedBox(width: 6),
              IconButton(
                tooltip: _t('editAction'),
                icon: const Icon(Icons.edit_outlined, size: 19, color: ManaraColors.sky),
                onPressed: () => _startEdit(o),
              ),
              IconButton(
                tooltip: _t('deleteAction'),
                icon: const Icon(Icons.delete_outline_rounded, size: 19, color: Color(0xFFFB7185)),
                onPressed: () => _deleteOfficer(o),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildParkingTab() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          widget.syncBanner,
          const SizedBox(height: 12),
          ManaraFormCard(
            title: _t('securityTitle'),
            icon: Icons.security_rounded,
            accentColor: const Color(0xFF60A5FA),
            children: [
              TextField(
                controller: widget.plateController,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(
                  _t('plateNumber'),
                  hintText: _t('plateHint'),
                  icon: Icons.directions_car_outlined,
                ),
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFF2563EB),
                  foregroundColor: Colors.white,
                  minimumSize: const Size.fromHeight(50),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                onPressed: widget.onSave,
                icon: const Icon(Icons.qr_code_scanner_rounded),
                label: Text(
                  _t('saveAndSync'),
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
