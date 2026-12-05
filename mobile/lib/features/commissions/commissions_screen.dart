import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:http/http.dart' as http;
import '../../core/app_config.dart';
import '../../core/app_translations.dart';
import '../../core/offline_sync_engine.dart';
import '../shared/manara_widgets.dart';

class Commissions2026Screen extends StatefulWidget {
  final String locale;
  final Map<String, dynamic> session;

  const Commissions2026Screen({
    super.key,
    required this.locale,
    required this.session,
  });

  @override
  State<Commissions2026Screen> createState() => _Commissions2026ScreenState();
}

class _Commissions2026ScreenState extends State<Commissions2026Screen> {
  static const String _cacheKey = 'commissions_villages_2026';
  static const String _defaultVillage = 'Coordination Régionale de Maradi (Siège)';

  static const List<Map<String, dynamic>> _commissions = [
    {'id': 'restauration', 'label': 'Restauration', 'color': 0xFFF59E0B, 'icon': Icons.restaurant_rounded},
    {'id': 'waqf', 'label': 'Infrastructures & Waqf', 'color': 0xFF10B981, 'icon': Icons.mosque_rounded},
    {'id': 'communication', 'label': 'Communication', 'color': 0xFF38BDF8, 'icon': Icons.campaign_rounded},
    {'id': 'ressources', 'label': 'Ressources', 'color': 0xFF14B8A6, 'icon': Icons.account_balance_wallet_rounded},
    {'id': 'hebergement', 'label': 'Hébergement', 'color': 0xFFA855F7, 'icon': Icons.hotel_rounded},
    {'id': 'oulemas', 'label': 'Conseil Oulémas', 'color': 0xFFEAB308, 'icon': Icons.menu_book_rounded},
    {'id': 'agaji', 'label': 'AGAJI (RRA)', 'color': 0xFFF43F5E, 'icon': Icons.health_and_safety_rounded},
  ];

  bool _loading = true;
  bool _isAdmin = false;
  String? _userVillage;
  String _selectedVillage = _defaultVillage;
  String _selectedCommission = 'restauration';
  String _searchQuery = '';

  // Map<villageName, Map<commissionId, List<Map<String, dynamic>>>>
  Map<String, Map<String, List<Map<String, dynamic>>>> _villagesData = {};

  String _t(String key) => AppTranslations.get(key, widget.locale);

  @override
  void initState() {
    super.initState();
    _isAdmin = (widget.session['role']?.toString().toUpperCase() ?? '') == 'ADMIN';
    _initData();
  }

  Map<String, List<Map<String, dynamic>>> _emptyVillageMap() {
    final map = <String, List<Map<String, dynamic>>>{};
    for (final c in _commissions) {
      map[c['id'] as String] = [];
    }
    return map;
  }

  Map<String, Map<String, List<Map<String, dynamic>>>> _seedDefaultData() {
    final maradi = _emptyVillageMap();
    maradi['restauration'] = [
      {'id': 'r1', 'role': 'Président', 'name': 'Elhadji Idrissa Haladou', 'phone': '96 97 06 20', 'notes': ''},
      {'id': 'r2', 'role': 'Vice Président', 'name': 'Elhadji Tsahirou Daouda', 'phone': '96 29 95 72', 'notes': ''},
      {'id': 'r3', 'role': 'Secrétaire général', 'name': 'Maman Mansour', 'phone': '96 10 33 54', 'notes': ''},
      {'id': 'r4', 'role': 'Secrétaire général adjoint', 'name': 'Sani Ali', 'phone': '81 69 96 14', 'notes': ''},
    ];
    maradi['waqf'] = [
      {'id': 'w1', 'role': 'Président', 'name': 'Elh Rabiou Moussa Tela', 'phone': '96 88 09 22', 'notes': 'Coordination Régionale'},
    ];
    maradi['oulemas'] = [
      {'id': 'o1', 'role': 'Président', 'name': 'Cheikh Dr. Ahmadou Tijani', 'phone': '', 'notes': 'Conseil des Oulémas'},
    ];
    return {_defaultVillage: maradi};
  }

  Future<void> _initData() async {
    setState(() => _loading = true);
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);
    final raw = box.get(_cacheKey);

    Map<String, Map<String, List<Map<String, dynamic>>>> loaded = {};
    if (raw is Map) {
      raw.forEach((vKey, vVal) {
        final commMap = _emptyVillageMap();
        if (vVal is Map) {
          vVal.forEach((cKey, cList) {
            if (cList is List) {
              commMap[cKey.toString()] = cList
                  .map((m) => Map<String, dynamic>.from(m as Map))
                  .toList();
            }
          });
        }
        loaded[vKey.toString()] = commMap;
      });
    }
    if (loaded.isEmpty) {
      loaded = _seedDefaultData();
      await box.put(_cacheKey, loaded);
    }

    // Check /api/auth/me for accurate role & village isolation
    final token = widget.session['accessToken']?.toString() ?? '';
    if (token.isNotEmpty) {
      try {
        final res = await http
            .get(
              Uri.parse('${AppConfig.apiBaseUrl}/api/auth/me'),
              headers: {'Authorization': 'Bearer $token'},
            )
            .timeout(const Duration(seconds: 8));
        if (res.statusCode == 200) {
          final me = jsonDecode(res.body) as Map<String, dynamic>;
          _isAdmin = (me['role']?.toString().toUpperCase() ?? '') == 'ADMIN';
          _userVillage = me['village']?.toString();
        }
      } catch (_) {
        // Use local session fallback
      }
    }

    if (!_isAdmin && _userVillage != null && _userVillage!.isNotEmpty) {
      if (!loaded.containsKey(_userVillage!)) {
        loaded[_userVillage!] = _emptyVillageMap();
        await box.put(_cacheKey, loaded);
      }
      _selectedVillage = _userVillage!;
    } else if (!loaded.containsKey(_selectedVillage)) {
      _selectedVillage = loaded.keys.first;
    }

    if (!mounted) return;
    setState(() {
      _villagesData = loaded;
      _loading = false;
    });
  }

  Future<void> _persistData() async {
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);
    await box.put(_cacheKey, _villagesData);
  }

  List<String> get _visibleVillages {
    if (_isAdmin) return _villagesData.keys.toList();
    if (_userVillage != null && _userVillage!.isNotEmpty) {
      return [_userVillage!];
    }
    return [_defaultVillage];
  }

  List<Map<String, dynamic>> get _currentMembers {
    final villageMap = _villagesData[_selectedVillage] ?? _emptyVillageMap();
    final list = villageMap[_selectedCommission] ?? [];
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return list;
    return list.where((m) {
      final name = (m['name'] ?? '').toString().toLowerCase();
      final role = (m['role'] ?? '').toString().toLowerCase();
      final phone = (m['phone'] ?? '').toString().toLowerCase();
      return name.contains(q) || role.contains(q) || phone.contains(q);
    }).toList();
  }

  Future<void> _showAddVillageDialog() async {
    final ctrl = TextEditingController();
    final name = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF111827),
        title: Text(_t('addVillage'), style: const TextStyle(color: Colors.white)),
        content: TextField(
          controller: ctrl,
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration(_t('sectionNameLabel')),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(_t('cancel')),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF10B981)),
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
            child: Text(_t('save'), style: const TextStyle(color: Colors.black)),
          ),
        ],
      ),
    );
    ctrl.dispose();

    if (name != null && name.isNotEmpty && !_villagesData.containsKey(name)) {
      setState(() {
        _villagesData[name] = _emptyVillageMap();
        _selectedVillage = name;
      });
      await _persistData();
    }
  }

  Future<void> _deleteVillage(String village) async {
    if (village == _defaultVillage || !_isAdmin) return;
    setState(() {
      _villagesData.remove(village);
      if (_selectedVillage == village) {
        _selectedVillage = _villagesData.keys.first;
      }
    });
    await _persistData();
  }

  Future<void> _openMemberSheet({Map<String, dynamic>? existing}) async {
    final nameCtrl = TextEditingController(text: existing?['name']?.toString() ?? '');
    final roleCtrl = TextEditingController(text: existing?['role']?.toString() ?? 'Membre');
    final phoneCtrl = TextEditingController(text: existing?['phone']?.toString() ?? '');

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: const Color(0xFF0F172A),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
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
              existing == null ? _t('addMember') : _t('memberName'),
              style: const TextStyle(
                color: Colors.white,
                fontSize: 17,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: nameCtrl,
              style: const TextStyle(color: Colors.white),
              decoration: manaraFieldDecoration(_t('memberName'), icon: Icons.person_outline),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: roleCtrl,
              style: const TextStyle(color: Colors.white),
              decoration: manaraFieldDecoration(_t('memberRole'), icon: Icons.badge_outlined),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: phoneCtrl,
              keyboardType: TextInputType.phone,
              style: const TextStyle(color: Colors.white),
              decoration: manaraFieldDecoration(_t('memberPhone'), icon: Icons.phone_outlined),
            ),
            const SizedBox(height: 16),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF10B981),
                foregroundColor: Colors.black,
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
              onPressed: () async {
                final mName = nameCtrl.text.trim();
                if (mName.isEmpty) return;

                final villageMap = _villagesData[_selectedVillage] ?? _emptyVillageMap();
                final list = List<Map<String, dynamic>>.from(
                  villageMap[_selectedCommission] ?? [],
                );

                if (existing != null) {
                  final idx = list.indexWhere((e) => e['id'] == existing['id']);
                  if (idx >= 0) {
                    list[idx] = {
                      'id': existing['id'],
                      'name': mName,
                      'role': roleCtrl.text.trim().isEmpty ? 'Membre' : roleCtrl.text.trim(),
                      'phone': phoneCtrl.text.trim(),
                      'notes': existing['notes'] ?? '',
                    };
                  }
                } else {
                  list.add({
                    'id': 'm_${DateTime.now().millisecondsSinceEpoch}',
                    'name': mName,
                    'role': roleCtrl.text.trim().isEmpty ? 'Membre' : roleCtrl.text.trim(),
                    'phone': phoneCtrl.text.trim(),
                    'notes': '',
                  });
                }

                setState(() {
                  villageMap[_selectedCommission] = list;
                  _villagesData[_selectedVillage] = villageMap;
                });
                await _persistData();
                if (ctx.mounted) Navigator.pop(ctx);
              },
              child: Text(_t('save'), style: const TextStyle(fontWeight: FontWeight.bold)),
            ),
          ],
        ),
      ),
    );

    nameCtrl.dispose();
    roleCtrl.dispose();
    phoneCtrl.dispose();
  }

  Future<void> _deleteMember(String id) async {
    final villageMap = _villagesData[_selectedVillage] ?? _emptyVillageMap();
    final list = List<Map<String, dynamic>>.from(villageMap[_selectedCommission] ?? []);
    list.removeWhere((m) => m['id'] == id);
    setState(() {
      villageMap[_selectedCommission] = list;
      _villagesData[_selectedVillage] = villageMap;
    });
    await _persistData();
  }

  @override
  Widget build(BuildContext context) {
    final isRtl = widget.locale == 'ar';
    final members = _currentMembers;

    return Directionality(
      textDirection: isRtl ? TextDirection.rtl : TextDirection.ltr,
      child: Scaffold(
        backgroundColor: const Color(0xFF0A0F1A),
        appBar: AppBar(
          backgroundColor: const Color(0xFF0F172A),
          title: Text(
            _t('commissionsTitle'),
            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
          ),
        ),
        floatingActionButton: FloatingActionButton.extended(
          backgroundColor: const Color(0xFF10B981),
          foregroundColor: Colors.black,
          onPressed: () => _openMemberSheet(),
          icon: const Icon(Icons.person_add_alt_1_rounded),
          label: Text(_t('addMember'), style: const TextStyle(fontWeight: FontWeight.bold)),
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
            : Column(
                children: [
                  _buildVillageSelector(),
                  _buildCommissionSelector(),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 6, 16, 8),
                    child: TextField(
                      onChanged: (v) => setState(() => _searchQuery = v),
                      style: const TextStyle(color: Colors.white),
                      decoration: manaraFieldDecoration(
                        _t('searchHint'),
                        icon: Icons.search_rounded,
                      ),
                    ),
                  ),
                  Expanded(
                    child: members.isEmpty
                        ? Center(
                            child: Text(
                              _t('emptyMembers'),
                              style: const TextStyle(color: Colors.white54, fontSize: 14),
                            ),
                          )
                        : ListView.builder(
                            padding: const EdgeInsets.fromLTRB(16, 4, 16, 90),
                            itemCount: members.length,
                            itemBuilder: (_, idx) => _buildMemberCard(members[idx], idx + 1),
                          ),
                  ),
                ],
              ),
      ),
    );
  }

  Widget _buildVillageSelector() {
    final villages = _visibleVillages;
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 6),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: const Color(0xFF111827),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
      ),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            const Icon(Icons.location_on_rounded, size: 16, color: Color(0xFF34D399)),
            const SizedBox(width: 8),
            ...villages.map((v) {
              final active = v == _selectedVillage;
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: GestureDetector(
                  onTap: () => setState(() => _selectedVillage = v),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                    decoration: BoxDecoration(
                      color: active ? const Color(0xFF10B981) : const Color(0xFF1E293B),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          v,
                          style: TextStyle(
                            color: active ? Colors.black : Colors.white70,
                            fontSize: 12,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        if (_isAdmin && v != _defaultVillage) ...[
                          const SizedBox(width: 6),
                          GestureDetector(
                            onTap: () => _deleteVillage(v),
                            child: Icon(
                              Icons.close_rounded,
                              size: 14,
                              color: active ? Colors.black87 : Colors.white54,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              );
            }),
            if (_isAdmin)
              GestureDetector(
                onTap: _showAddVillageDialog,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                  decoration: BoxDecoration(
                    color: const Color(0xFF10B981).withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: const Color(0xFF10B981).withValues(alpha: 0.4)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.add_rounded, size: 14, color: Color(0xFF34D399)),
                      const SizedBox(width: 4),
                      Text(
                        _t('addVillage'),
                        style: const TextStyle(
                          color: Color(0xFF34D399),
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildCommissionSelector() {
    final villageMap = _villagesData[_selectedVillage] ?? _emptyVillageMap();
    return SizedBox(
      height: 76,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
        itemCount: _commissions.length,
        itemBuilder: (_, idx) {
          final c = _commissions[idx];
          final id = c['id'] as String;
          final color = Color(c['color'] as int);
          final active = id == _selectedCommission;
          final count = (villageMap[id] ?? []).length;

          return GestureDetector(
            onTap: () => setState(() => _selectedCommission = id),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              margin: const EdgeInsets.only(right: 10),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(
                color: active ? color.withValues(alpha: 0.18) : const Color(0xFF111827),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: active ? color : Colors.white.withValues(alpha: 0.08),
                  width: active ? 1.5 : 1,
                ),
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(c['icon'] as IconData, size: 15, color: color),
                      const SizedBox(width: 6),
                      Text(
                        c['label'] as String,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '$count membres',
                    style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w600),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildMemberCard(Map<String, dynamic> m, int index) {
    final role = (m['role'] ?? 'Membre').toString();
    final name = (m['name'] ?? '').toString();
    final phone = (m['phone'] ?? '').toString();

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF111827),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.white.withValues(alpha: 0.07)),
      ),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: const Color(0xFF10B981).withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Text(
              index.toString().padLeft(2, '0'),
              style: const TextStyle(
                color: Color(0xFF34D399),
                fontWeight: FontWeight.bold,
                fontSize: 12,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  name,
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 4),
                Wrap(
                  spacing: 8,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: const Color(0xFF1E293B),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        role,
                        style: const TextStyle(color: Color(0xFF34D399), fontSize: 11),
                      ),
                    ),
                    if (phone.isNotEmpty)
                      Text(
                        phone,
                        style: const TextStyle(color: Colors.white60, fontSize: 12),
                      ),
                  ],
                ),
              ],
            ),
          ),
          IconButton(
            icon: const Icon(Icons.edit_outlined, size: 18, color: Colors.white54),
            onPressed: () => _openMemberSheet(existing: m),
          ),
          IconButton(
            icon: const Icon(Icons.delete_outline_rounded, size: 18, color: Color(0xFFF43F5E)),
            onPressed: () => _deleteMember(m['id'].toString()),
          ),
        ],
      ),
    );
  }
}
