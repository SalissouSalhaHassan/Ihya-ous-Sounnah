import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../../core/app_translations.dart';
import '../../core/auth_http.dart';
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
  static const String _cacheKey = 'commissions_villages_full_v3';
  static const String _legacyCacheKey = 'commissions_villages_2026';
  static const String _cloudMigratedKey = 'commissions_cloud_migrated_v1';
  static const String _defaultVillage = 'Coordination Régionale de Maradi (Siège)';

  static const List<Map<String, dynamic>> _commissions = [
    {
      'id': 'restauration',
      'label': 'Restauration',
      'fullTitle': 'COMMISSION RESTAURATION',
      'color': 0xFFF59E0B,
      'icon': Icons.restaurant_rounded,
    },
    {
      'id': 'waqf',
      'label': 'Infrastructures & Waqf',
      'fullTitle': 'COMMISSION EQUIPEMENT, INFRASTRUCTURES ET PROMOTION DE WAQF',
      'color': 0xFF10B981,
      'icon': Icons.mosque_rounded,
    },
    {
      'id': 'communication',
      'label': 'Communication',
      'fullTitle': 'COMMISSION COMMUNICATION',
      'color': 0xFF38BDF8,
      'icon': Icons.campaign_rounded,
    },
    {
      'id': 'ressources',
      'label': 'Ressources',
      'fullTitle': 'COMMISSION MOBILISATION DES RESSOURCES',
      'color': 0xFF14B8A6,
      'icon': Icons.account_balance_wallet_rounded,
    },
    {
      'id': 'hebergement',
      'label': 'Hébergement',
      'fullTitle': 'COMMISSION HEBERGEMENT',
      'color': 0xFFA855F7,
      'icon': Icons.hotel_rounded,
    },
    {
      'id': 'oulemas',
      'label': 'Conseil Oulémas',
      'fullTitle': 'CONSEIL REGIONAL DES OULEMAS',
      'color': 0xFFEAB308,
      'icon': Icons.menu_book_rounded,
    },
    {
      'id': 'agaji',
      'label': 'AGAJI (RRA)',
      'fullTitle': 'REGIE REGIONALE DES AGAJIS (RRA)',
      'color': 0xFFF43F5E,
      'icon': Icons.health_and_safety_rounded,
    },
  ];

  bool _loading = true;
  bool _syncing = false;
  bool _isAdmin = false;
  String? _syncError;
  String? _userVillage;
  String _selectedVillage = _defaultVillage;
  String _selectedCommission = 'restauration';
  String _searchQuery = '';

  Map<String, Map<String, List<Map<String, dynamic>>>> _villagesData = {};
  final Map<String, String> _villageKeys = {};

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

  Map<String, String> _m(String id, String role, String name, [String phone = '']) {
    return {'id': id, 'role': role, 'name': name, 'phone': phone, 'notes': ''};
  }

  Map<String, List<Map<String, dynamic>>> _officialMaradiRoster() {
    return {
      'restauration': [
        _m('r01', 'Président', 'Elhadji Idrissa Haladou', '96 97 06 20'),
        _m('r02', 'Vice Président', 'Elhadji Tsahirou Daouda', '96 29 95 72'),
        _m('r03', 'Secrétaire général', 'Maman Mansour', '96 10 33 54'),
        _m('r04', 'Secrétaire général adjoint', 'Sani Ali', '81 69 96 14'),
        _m('r05', 'Membre', 'Elhadji Boukari Ibrahim Bara'),
        _m('r06', 'Membre', 'Elhadji Yaou Na Yaou', '96 98 52 92'),
        _m('r07', 'Membre', 'Chapii Hachimou', '94 45 71 94'),
        _m('r08', 'Membre', 'Tidjani Zakiya', '97 07 09 50'),
        _m('r09', 'Membre', 'Boukari Dan Barno'),
        _m('r10', 'Membre', 'Chaibou Djibo', '96 98 77 28'),
        _m('r11', 'Membre', 'Halilou Dan Gambo', '96 87 50 43'),
        _m('r12', 'Membre', 'Tassiou Youssoufa', '96 97 26 77'),
        _m('r13', 'Membre', 'Elhadji Aboubacar Mai Taki', '96 98 91 37'),
        _m('r14', 'Membre', 'Ado Souley', '94 22 60 33'),
        _m('r15', 'Membre', 'Moussa Harouna', '91 39 79 33'),
        _m('r16', 'Membre', 'Mourtala Youssoufa', '96 13 78 38'),
        _m('r17', 'Membre', 'Tsayabou Salifou', '74 66 75 25'),
        _m('r18', 'Membre', 'Sani Ibrahim'),
        _m('r19', 'Membre', 'Dodo Pampo Bello', '97 79 74 10'),
        _m('r20', 'Membre', 'Moussa Ado', '91 53 04 24'),
        _m('r21', 'Membre', 'Mamane Abdou', '96 87 85 23'),
        _m('r22', 'Membre', 'Sabiou Sani', '92 47 30 03'),
        _m('r23', 'Membre', 'Inoussa Mai Wanki', '99 44 97 46'),
        _m('r24', 'Membre', 'Elhadji Aboubacar Mai Ragouna', '96 87 78 91'),
      ],
      'waqf': [
        _m('w01', 'Président', 'Elh Tassiou Oumarou Komma', '96 97 56 58'),
        _m('w02', 'Vice-Président', 'Elhadji Yaou Na Yaou', '96 98 52 92'),
        _m('w03', 'Secrétaire', 'Elhadji Rabiou Yar Kassou', '96 58 13 57'),
        _m('w04', 'Caissier', 'Elhadji Hamissou Mai-Magani', '96 88 77 38'),
        _m('w05', 'Membre', 'Elhadji Hamza Gonda', '96 97 30 02'),
        _m('w06', 'Membre', 'Hakilou Hamissou', '96 89 82 28'),
        _m('w07', 'Membre', 'Aminou Saadou', '96 47 25 70'),
        _m('w08', 'Membre', 'Larwanou Iro', '96 27 72 62'),
        _m('w09', 'Membre', 'Aboubacar Saadou (Ingénieur)', '96 28 66 78'),
        _m('w10', 'Membre', 'Oumarou Malan Idi', '96 66 27 28'),
        _m('w11', 'Membre', 'Mourtala Sabiou', '96 89 36 99'),
        _m('w12', 'Membre', 'Montaka Sani'),
      ],
      'communication': [
        _m('c01', 'Président', 'Elhadji Habibou Saâdou', '96 89 53 83'),
        _m('c02', 'Vice-Président', 'Mahamadou Ibrahim', '94 24 12 07'),
        _m('c03', 'Secrétaire', 'Mamane Abdou', '96 40 95 72'),
        _m('c04', 'Membre', 'Mamane Saidou', '96 99 06 44'),
        _m('c05', 'Membre', 'Moutari Kalla', '96 98 88 34'),
        _m('c06', 'Membre', 'Ibrahim Idi', '96 43 17 40'),
        _m('c07', 'Membre', 'Saadou Souley', '96 99 59 86'),
        _m('c08', 'Membre', 'Garba Salaou', '96 27 09 10'),
        _m('c09', 'Membre', 'Elhadji Roufai', '96 10 34 43'),
        _m('c10', 'Membre', 'Hamissou Adamou', '96 87 40 90'),
        _m('c11', 'Membre', 'Abass Rabiou', '96 97 14 97'),
      ],
      'ressources': [
        _m('rs01', 'Président', 'Elhadji Saadou Dan Bago', '96 88 11 70'),
        _m('rs02', 'Vice-Président', 'Elh Hadi Tanimoune'),
        _m('rs03', 'Secrétaire', 'Elhadji Habibou Habou', '96 08 88 67'),
        _m('rs04', 'Membre', 'Maarou Sama'),
        _m('rs05', 'Membre', 'Elhadji Aboubacar Mai Taki'),
        _m('rs06', 'Membre', 'Elhadji Adamou Sai Ahankali'),
        _m('rs07', 'Membre', 'Elhadji Habibou Issa Dit Chougaba'),
        _m('rs08', 'Membre', 'Elhadji Halilou Oumarou Komma'),
      ],
      'hebergement': [
        _m('h01', 'Président', 'Elhadji Salissou Mai SG', '96 97 92 32'),
        _m('h02', 'Vice-Président', 'Elhadji Hamissou Souley', '94 67 59 19'),
        _m('h03', 'Secrétaire', 'Mamane Mato', '96 40 96 58'),
        _m('h04', 'Membre', 'Elh Ousseini'),
        _m('h05', 'Membre', 'Mal Lawi'),
        _m('h06', 'Membre', 'Ousmane Kalgon Beta', '96 55 43 32'),
        _m('h07', 'Membre', 'Elhadji Laoui'),
        _m('h08', 'Membre', 'Hamissou Idi'),
        _m('h09', 'Membre', 'Mamane Hadi Laouali'),
        _m('h10', 'Membre', 'Elhadji Bassirou Souley'),
        _m('h11', 'Membre', 'Mahamane Sani Tanko'),
        _m('h12', 'Membre', 'Samaila Yacouba'),
        _m('h13', 'Membre', 'Rabé Ousmane'),
        _m('h14', 'Membre', 'Mahamane Sani Balla'),
        _m('h15', 'Membre', 'Saadou Salaou'),
        _m('h16', 'Membre', 'Mahamane Djamilou'),
        _m('h17', 'Membre', 'Djamilou Hamidou'),
        _m('h18', 'Membre', 'Ibrahim Aboubacar'),
        _m('h19', 'Membre', 'Mahamane Sani Daouda'),
        _m('h20', 'Membre', 'Issaka Dan Narba'),
        _m('h21', 'Membre', 'Sani Issa'),
        _m('h22', 'Membre', 'Salaou Issa'),
        _m('h23', 'Membre', 'Tassiou Ibrahim'),
        _m('h24', 'Membre', 'Ousmane Kataré'),
      ],
      'oulemas': [
        _m('o01', 'Président', 'Malam Khalid Habibu', '96 59 10 49'),
        _m('o02', 'Vice-président', 'Malam Hamza Lawali', '96 05 19 56'),
        _m('o03', 'Secrétaire', '—'),
        _m('o04', 'Secrétaire financier', 'Malam Salisu Sani', '98 87 01 22'),
        _m('o05', 'Membre', 'Malam Lawali Alhasan Kurte', '96 25 67 13'),
        _m('o06', 'Membre', 'Malam Abubakar Ibrahim', '96 97 99 62'),
        _m('o07', 'Membre', 'Malam Rabiu Abubakar', '96 50 85 53'),
        _m('o08', 'Membre', 'Malam Isa Muhammad', '96 66 10 37'),
        _m('o09', 'Membre', 'Malam Habibu Yahya', '96 32 83 15'),
        _m('o10', 'Membre', 'Malam Musa Ousman', '96 69 11 08'),
        _m('o11', 'Membre', 'Malam Oumar Muhammad', '94 91 85 44'),
        _m('o12', 'Membre', 'Malam Mansir Huzaifa', '96 26 47 01'),
        _m('o13', 'Membre', 'Malam Zabairu Ahmad', '95 75 58 20'),
        _m('o14', 'Membre', 'Malam Isa Ahmad', '95 51 95 82'),
        _m('o15', 'Membre', 'Malam Mahammad Lawali Abubakar', '96 06 92 66'),
        _m('o16', 'Membre', 'Malam Tayyabu Ammani', '96 47 74 86'),
        _m('o17', 'Membre', 'Alaramma Kabiru Yusufa', '96 98 91 69'),
        _m('o18', 'Membre', 'Alaramma Aliyyu Habibu', '96 19 35 49'),
        _m('o19', 'Membre', 'Alaramma Mourtala Habibu', '95 80 59 74'),
        _m('o20', 'Membre', 'Alaramma Mustafa Rabiu', '94 99 69 87'),
        _m('o21', 'Membre', 'Alaramma Izzuddini', '94 23 70 38'),
      ],
      'agaji': [
        _m('a01', 'Président', 'Souleymane Hachimou', '96 56 57 68'),
        _m('a02', '1er vice-président', 'Noura Sani', '99 37 11 11'),
        _m('a03', '2ème vice-président', 'Chaibou Salihou', '96 27 77 42'),
        _m('a04', 'Secrétaire général', 'Issaka Ousmane', '91 78 97 79'),
        _m('a05', 'Secrétaire général 1er Adjoint', 'Rabiou Mantaou', '97 63 77 92'),
        _m('a06', 'Secrétaire général 2ème Adjoint', 'Ismaila Hachimou', '80 27 25 67'),
        _m('a07', 'Secrétaire Financier', 'Abousoufianou Ibrahim', '96 89 27 28'),
        _m('a08', 'Secrétaire Financier Adjoint', 'Hamza Halilou', '94 40 17 32'),
        _m('a09', 'Commandant des ordres des Agaji', 'Sani Garba', '94 66 16 35'),
        _m('a10', 'Commandant des ordres 1er Adjoint', 'Idrissa Saley', '99 34 81 81'),
        _m('a11', 'Commandant des ordres 2ème Adjoint', 'Zakaria A. Maman', '96 18 99 54'),
        _m('a12', 'Secrétaire à l\'éducation et Formation', 'Achirou Salifou', '98 22 40 42'),
        _m('a13', 'Secrétaire à l\'éducation Adjoint', 'Rabiou Abdoul Karim', '96 70 22 34'),
        _m('a14', 'Secrétaire ordre et discipline', 'Ismaila Souleymane', '94 08 13 94'),
        _m('a15', 'Secrétaire ordre et discipline Adjoint', 'Moustapha Aboubacar', '96 70 85 37'),
        _m('a16', 'Secrétaire affaires sociales & solidarité', 'Tassiou Issa', '96 90 98 12'),
        _m('a17', 'Secrétaire affaires sociales (Adjoint)', 'Saâdou Salaou'),
        _m('a18', 'Secrétaire à la communication', 'Moussa Konaté', '98 02 83 83'),
        _m('a19', 'Secrétaire communication Adjoint', 'Hamissou Sani', '96 70 21 24'),
        _m('a20', 'Secrétaire gestion du Patrimoine', 'Rabilou Mamane', '95 33 02 07'),
        _m('a21', 'Secrétaire gestion Patrimoine Adjoint', 'Sabiou Abdoulaye', '91 86 86 30'),
        _m('a22', 'Secrétaire aux affaires Juridiques', 'Abdoul Aziz Aboubacar', '94 08 88 24'),
        _m('a23', 'Secrétaire affaires Juridiques Adjoint', 'Daouda Djibril', '84 19 30 70'),
        _m('a24', 'Inspecteur Principal', 'Ibrahim Abdou', '96 83 11 11'),
        _m('a25', 'Inspecteur Principal Adjoint', 'Hinsa Idé', '88 21 28 06'),
      ],
    };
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

  Map<String, dynamic> _normalizeFromServerMember(Map raw, String commId, int idx) {
    return {
      'id': (raw['id'] ?? '${commId}_${idx + 1}').toString(),
      'name': (raw['name'] ?? '').toString(),
      'role': (raw['fonction'] ?? raw['role'] ?? 'Membre').toString(),
      'phone': (raw['contact'] ?? raw['phone'] ?? '').toString(),
      'address': (raw['address'] ?? '').toString(),
      'email': (raw['email'] ?? '').toString(),
      'nationalId': (raw['nationalId'] ?? '').toString(),
      'notes': (raw['notes'] ?? '').toString(),
    };
  }

  Map<String, dynamic> _toServerPayload(String villageName, Map<String, List<Map<String, dynamic>>> commMap) {
    final normalizedComms = <String, List<Map<String, dynamic>>>{};
    commMap.forEach((cid, list) {
      normalizedComms[cid] = list.asMap().entries.map((entry) {
        final idx = entry.key;
        final m = entry.value;
        return {
          'id': (m['id'] ?? '${cid}_${idx + 1}').toString(),
          'num': (idx + 1).toString().padLeft(2, '0'),
          'fonction': (m['role'] ?? m['fonction'] ?? 'Membre').toString(),
          'name': (m['name'] ?? '').toString(),
          'contact': (m['phone'] ?? m['contact'] ?? '').toString(),
          'address': (m['address'] ?? '').toString(),
          'email': (m['email'] ?? '').toString(),
          'nationalId': (m['nationalId'] ?? '').toString(),
          'notes': (m['notes'] ?? '').toString(),
        };
      }).toList();
    });

    final villageKey = _villageKeys[villageName] ??
        (villageName == _defaultVillage ? 'maradi-cr' : '');
    return {
      if (villageKey.isNotEmpty) 'villageKey': villageKey,
      'villageName': villageName,
      'commissions': normalizedComms,
    };
  }

  Future<bool> _syncVillageToServer(String villageName, {bool silent = false}) async {
    final commMap = _villagesData[villageName];
    if (commMap == null) return false;
    if (mounted) {
      setState(() {
        _syncing = true;
        _syncError = null;
      });
    }
    bool synced = false;
    String? errMsg;
    try {
      final res = await ManaraAuthHttp.post(
        '/api/commissions',
        _toServerPayload(villageName, commMap),
      );
      if (res.statusCode == 200 || res.statusCode == 201) {
        synced = true;
        final decoded = jsonDecode(res.body);
        if (decoded is Map && decoded['directory'] is Map) {
          final vKey = (decoded['directory']['villageKey'] ?? '').toString();
          if (vKey.isNotEmpty) _villageKeys[villageName] = vKey;
        }
      } else if (res.statusCode == 401) {
        errMsg = _t('sessionExpired');
      } else {
        errMsg = 'HTTP ${res.statusCode}';
      }
    } catch (_) {
      synced = false;
      errMsg = _t('syncFailed');
    } finally {
      if (mounted) {
        setState(() {
          _syncing = false;
          _syncError = errMsg;
        });
      }
    }

    if (!silent) {
      _snack(
        synced ? _t('savedOnline') : (errMsg ?? _t('savedOfflinePending')),
        synced ? ManaraColors.emerald : const Color(0xFFD97706),
      );
    }
    return synced;
  }

  Future<void> _initData() async {
    setState(() {
      _loading = true;
      _syncError = null;
    });
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);
    final raw = box.get(_cacheKey);

    Map<String, Map<String, List<Map<String, dynamic>>>> localLoaded = {};
    if (raw is Map) {
      raw.forEach((vKey, vVal) {
        final commMap = _emptyVillageMap();
        if (vVal is Map) {
          vVal.forEach((cKey, cList) {
            if (cList is List) {
              commMap[cKey.toString()] = cList
                  .whereType<Map>()
                  .map((m) => Map<String, dynamic>.from(m))
                  .toList();
            }
          });
        }
        localLoaded[vKey.toString()] = commMap;
      });
    }

    if (localLoaded.isEmpty) {
      localLoaded[_defaultVillage] = _officialMaradiRoster();
      final legacy = box.get(_legacyCacheKey);
      if (legacy is Map) {
        legacy.forEach((vKey, vVal) {
          final vName = vKey.toString();
          if (vName != _defaultVillage && vVal is Map) {
            final commMap = _emptyVillageMap();
            vVal.forEach((cKey, cList) {
              if (cList is List) {
                commMap[cKey.toString()] = cList
                    .whereType<Map>()
                    .map((m) => Map<String, dynamic>.from(m))
                    .toList();
              }
            });
            localLoaded[vName] = commMap;
          }
        });
      }
    }

    Map<String, Map<String, List<Map<String, dynamic>>>> finalData = localLoaded;

    // Fetch live shared directories from /api/commissions (with automatic JWT refresh)
    try {
      final res = await ManaraAuthHttp.get('/api/commissions');
      if (res.statusCode == 200) {
        final body = jsonDecode(res.body) as Map<String, dynamic>;
        _isAdmin = body['isAdmin'] == true;
        _userVillage = body['village']?.toString();

        final rawDirs = (body['directories'] as List?) ?? [];
        if (rawDirs.isNotEmpty) {
          final serverMap = <String, Map<String, List<Map<String, dynamic>>>>{};
          for (final item in rawDirs) {
            if (item is! Map) continue;
            final vName = (item['villageName'] ?? '').toString().trim();
            final vKey = (item['villageKey'] ?? '').toString().trim();
            if (vName.isEmpty) continue;
            if (vKey.isNotEmpty) _villageKeys[vName] = vKey;

            final commMap = _emptyVillageMap();
            final comms = item['commissions'];
            if (comms is Map) {
              comms.forEach((cid, list) {
                if (list is List) {
                  commMap[cid.toString()] = list
                      .whereType<Map>()
                      .toList()
                      .asMap()
                      .entries
                      .map((e) => _normalizeFromServerMember(e.value, cid.toString(), e.key))
                      .toList();
                }
              });
            }
            serverMap[vName] = commMap;
          }

          // One-time migration of any members/villages added locally on mobile before cloud sync
          final alreadyMigrated = box.get(_cloudMigratedKey) == true;
          if (!alreadyMigrated) {
            for (final entry in localLoaded.entries) {
              final vName = entry.key;
              final localComms = entry.value;
              if (!serverMap.containsKey(vName)) {
                serverMap[vName] = localComms;
                _villagesData = serverMap;
                await _syncVillageToServer(vName, silent: true);
              } else {
                bool changed = false;
                localComms.forEach((cid, localMembers) {
                  final serverMembers = serverMap[vName]![cid] ?? [];
                  final serverNames = serverMembers
                      .map((m) => (m['name'] ?? '').toString().toLowerCase().trim())
                      .toSet();
                  for (final lm in localMembers) {
                    final lid = (lm['id'] ?? '').toString();
                    final lname = (lm['name'] ?? '').toString().toLowerCase().trim();
                    if (lid.startsWith('m_') && lname.isNotEmpty && !serverNames.contains(lname)) {
                      serverMembers.add(lm);
                      serverNames.add(lname);
                      changed = true;
                    }
                  }
                  serverMap[vName]![cid] = serverMembers;
                });
                if (changed) {
                  _villagesData = serverMap;
                  await _syncVillageToServer(vName, silent: true);
                }
              }
            }
            await box.put(_cloudMigratedKey, true);
          }

          finalData = serverMap;
          await box.put(_cacheKey, finalData);
        } else {
          // Server has no villages yet -> seed Supabase with local/official roster
          _villagesData = localLoaded;
          for (final vName in localLoaded.keys) {
            await _syncVillageToServer(vName, silent: true);
          }
          await box.put(_cloudMigratedKey, true);
          await box.put(_cacheKey, localLoaded);
        }
      } else if (res.statusCode == 401) {
        _syncError = _t('sessionExpired');
      } else {
        _syncError = 'HTTP ${res.statusCode}';
      }
    } catch (_) {
      _syncError = _t('syncFailed');
    }

    // Ensure official Maradi roster is never empty if offline before first seed
    if (finalData.containsKey(_defaultVillage)) {
      final official = _officialMaradiRoster();
      final currentMaradi = finalData[_defaultVillage] ?? _emptyVillageMap();
      bool repaired = false;
      official.forEach((commId, officialMembers) {
        if ((currentMaradi[commId] ?? []).isEmpty && officialMembers.isNotEmpty) {
          currentMaradi[commId] = officialMembers;
          repaired = true;
        }
      });
      if (repaired) {
        finalData[_defaultVillage] = currentMaradi;
        await box.put(_cacheKey, finalData);
      }
    }

    if (!_isAdmin && _userVillage != null && _userVillage!.isNotEmpty) {
      if (!finalData.containsKey(_userVillage!)) {
        finalData[_userVillage!] = _emptyVillageMap();
        await box.put(_cacheKey, finalData);
      }
      _selectedVillage = _userVillage!;
    } else if (!finalData.containsKey(_selectedVillage) && finalData.isNotEmpty) {
      _selectedVillage = finalData.keys.first;
    }

    if (!mounted) return;
    setState(() {
      _villagesData = finalData;
      _loading = false;
    });
  }

  Future<void> _persistData({String? syncVillage}) async {
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);
    await box.put(_cacheKey, _villagesData);
    if (syncVillage != null) {
      await _syncVillageToServer(syncVillage);
    }
  }

  List<String> get _visibleVillages {
    if (_isAdmin) return _villagesData.keys.toList();
    if (_userVillage != null && _userVillage!.isNotEmpty) {
      return [_userVillage!];
    }
    return [_defaultVillage];
  }

  Map<String, dynamic> get _selectedCommissionMeta {
    return _commissions.firstWhere(
      (c) => c['id'] == _selectedCommission,
      orElse: () => _commissions.first,
    );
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
    final namesText = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: ManaraColors.surface,
        title: Text(_t('addVillage'), style: const TextStyle(color: Colors.white)),
        content: TextField(
          controller: ctrl,
          maxLines: 3,
          style: const TextStyle(color: Colors.white),
          decoration: manaraFieldDecoration(
            _t('sectionNameLabel'),
            hintText: 'Ex: Madarounfa\nTessaoua',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(_t('cancel')),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: ManaraColors.emerald,
              foregroundColor: Colors.black,
            ),
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
            child: Text(_t('save'), style: const TextStyle(fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
    ctrl.dispose();

    if (namesText != null && namesText.isNotEmpty) {
      final lines = namesText
          .split('\n')
          .map((s) => s.trim())
          .where((s) => s.isNotEmpty)
          .toList();
      if (lines.isEmpty) return;

      setState(() {
        for (final name in lines) {
          if (!_villagesData.containsKey(name)) {
            _villagesData[name] = _emptyVillageMap();
          }
        }
        _selectedVillage = lines.first;
      });
      await _persistData();
      for (final name in lines) {
        await _syncVillageToServer(name, silent: name != lines.last);
      }
    }
  }

  Future<void> _deleteVillage(String village) async {
    if (village == _defaultVillage || !_isAdmin) return;
    final vKey = _villageKeys[village] ?? '';
    setState(() {
      _villagesData.remove(village);
      if (_selectedVillage == village) {
        _selectedVillage = _villagesData.keys.first;
      }
    });
    await _persistData();
    try {
      await ManaraAuthHttp.delete(
        '/api/commissions?villageKey=${Uri.encodeComponent(vKey)}&villageName=${Uri.encodeComponent(village)}',
      );
    } catch (_) {
      // ignore if offline
    }
  }

  Future<void> _openMemberSheet({Map<String, dynamic>? existing}) async {
    final nameCtrl = TextEditingController(text: existing?['name']?.toString() ?? '');
    final roleCtrl = TextEditingController(text: existing?['role']?.toString() ?? 'Membre');
    final phoneCtrl = TextEditingController(text: existing?['phone']?.toString() ?? '');

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: ManaraColors.surface,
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
                fontWeight: FontWeight.w800,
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
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: ManaraColors.emerald,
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
                      ...existing,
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
                    'address': '',
                    'email': '',
                    'nationalId': '',
                    'notes': '',
                  });
                }

                setState(() {
                  villageMap[_selectedCommission] = list;
                  _villagesData[_selectedVillage] = villageMap;
                });
                if (ctx.mounted) Navigator.pop(ctx);
                await _persistData(syncVillage: _selectedVillage);
              },
              child: Text(_t('save'), style: const TextStyle(fontWeight: FontWeight.w800)),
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
    await _persistData(syncVillage: _selectedVillage);
  }

  @override
  Widget build(BuildContext context) {
    final isRtl = widget.locale == 'ar';
    final members = _currentMembers;
    final commMeta = _selectedCommissionMeta;
    final commColor = Color(commMeta['color'] as int);

    return Directionality(
      textDirection: isRtl ? TextDirection.rtl : TextDirection.ltr,
      child: Scaffold(
        backgroundColor: ManaraColors.bgDeep,
        appBar: AppBar(
          backgroundColor: const Color(0xFF09101D),
          surfaceTintColor: Colors.transparent,
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                _t('commissionsTitle'),
                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
              ),
              const Text(
                'C/R Maradi • Elh Rabiou Moussa Tela',
                style: TextStyle(fontSize: 10.5, color: ManaraColors.emeraldBright),
              ),
            ],
          ),
          actions: [
            IconButton(
              tooltip: 'Refresh',
              onPressed: _syncing ? null : _initData,
              icon: _syncing
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: ManaraColors.emeraldBright,
                      ),
                    )
                  : const Icon(Icons.refresh_rounded, color: ManaraColors.emeraldBright),
            ),
          ],
        ),
        floatingActionButton: FloatingActionButton.extended(
          backgroundColor: ManaraColors.emerald,
          foregroundColor: Colors.black,
          onPressed: () => _openMemberSheet(),
          icon: const Icon(Icons.person_add_alt_1_rounded),
          label: Text(_t('addMember'), style: const TextStyle(fontWeight: FontWeight.w800)),
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator(color: ManaraColors.emerald))
            : Column(
                children: [
                  if (_syncError != null)
                    Container(
                      margin: const EdgeInsets.fromLTRB(16, 10, 16, 0),
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF59E0B).withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: const Color(0xFFF59E0B).withValues(alpha: 0.4),
                        ),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.cloud_off_rounded, size: 17, color: Color(0xFFFCD34D)),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              _syncError!,
                              style: const TextStyle(
                                color: Color(0xFFFCD34D),
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          TextButton(
                            onPressed: _initData,
                            child: Text(_t('syncNow'), style: const TextStyle(fontSize: 11)),
                          ),
                        ],
                      ),
                    ),
                  _buildVillageSelector(),
                  _buildCommissionSelector(),
                  Container(
                    margin: const EdgeInsets.fromLTRB(16, 4, 16, 6),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    decoration: BoxDecoration(
                      color: commColor.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: commColor.withValues(alpha: 0.32)),
                    ),
                    child: Row(
                      children: [
                        Icon(commMeta['icon'] as IconData, size: 17, color: commColor),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            commMeta['fullTitle'] as String,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: commColor,
                              fontWeight: FontWeight.w800,
                              fontSize: 11.5,
                            ),
                          ),
                        ),
                        Text(
                          '${members.length}',
                          style: TextStyle(
                            color: commColor,
                            fontWeight: FontWeight.w900,
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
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
                    child: RefreshIndicator(
                      color: ManaraColors.emerald,
                      onRefresh: _initData,
                      child: members.isEmpty
                          ? ListView(
                              children: [
                                SizedBox(
                                  height: 220,
                                  child: Center(
                                    child: Text(
                                      _t('emptyMembers'),
                                      style: const TextStyle(color: Colors.white54, fontSize: 14),
                                    ),
                                  ),
                                ),
                              ],
                            )
                          : ListView.builder(
                              padding: const EdgeInsets.fromLTRB(16, 4, 16, 90),
                              itemCount: members.length,
                              itemBuilder: (_, idx) => _buildMemberCard(members[idx], idx + 1),
                            ),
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
      margin: const EdgeInsets.fromLTRB(16, 10, 16, 4),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(
        color: ManaraColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
      ),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            const Icon(Icons.location_on_rounded, size: 16, color: ManaraColors.emeraldBright),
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
                      color: active ? ManaraColors.emerald : const Color(0xFF1E293B),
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
                            fontWeight: FontWeight.w800,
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
                    color: ManaraColors.emerald.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: ManaraColors.emerald.withValues(alpha: 0.4)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.add_rounded, size: 14, color: ManaraColors.emeraldBright),
                      const SizedBox(width: 4),
                      Text(
                        _t('addVillage'),
                        style: const TextStyle(
                          color: ManaraColors.emeraldBright,
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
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
      height: 74,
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
                color: active ? color.withValues(alpha: 0.20) : ManaraColors.surface,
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
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    '$count membres',
                    style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w700),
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
    final isLeader = role.toLowerCase().contains('président') ||
        role.toLowerCase().contains('secrétaire') ||
        role.toLowerCase().contains('commandant');

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: ManaraColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isLeader
              ? ManaraColors.emerald.withValues(alpha: 0.30)
              : Colors.white.withValues(alpha: 0.07),
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: ManaraColors.emerald.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Text(
              index.toString().padLeft(2, '0'),
              style: const TextStyle(
                color: ManaraColors.emeraldBright,
                fontWeight: FontWeight.w800,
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
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 4),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: isLeader
                            ? ManaraColors.emerald.withValues(alpha: 0.18)
                            : const Color(0xFF1E293B),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        role,
                        style: TextStyle(
                          color: isLeader ? ManaraColors.emeraldBright : const Color(0xFFCBD5E1),
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    if (phone.isNotEmpty)
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.phone_rounded, size: 12, color: ManaraColors.emeraldBright),
                          const SizedBox(width: 4),
                          Text(
                            phone,
                            style: const TextStyle(
                              color: ManaraColors.emeraldBright,
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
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
