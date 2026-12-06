import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../../core/app_translations.dart';
import '../../core/auth_http.dart';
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
  static const String _cacheKey = 'bilan_fiches_web_v2';

  bool _loading = true;
  bool _submitting = false;
  bool _isOffline = false;
  String? _syncError;
  String _mode = 'display'; // 'display' | 'form'
  String _activeTab = 'structure';
  String _searchQuery = '';

  bool _isAdmin = false;
  String? _userVillage;
  List<Map<String, dynamic>> _fiches = [];
  String? _editingId;

  // Header & Text fields
  final _sectionCtrl = TextEditingController();
  final _faitACtrl = TextEditingController(text: 'Maradi');
  final _relAuthoritiesCtrl = TextEditingController();
  final _relOngCtrl = TextEditingController();
  final _pointsFortsCtrl = TextEditingController();
  final _pointsAmeliorerCtrl = TextEditingController();

  // Structured Web-compatible arrays
  late List<Map<String, dynamic>> _reunions;
  late List<Map<String, dynamic>> _commissions;
  late List<Map<String, dynamic>> _preachers;
  late List<Map<String, dynamic>> _serieA;
  late List<Map<String, dynamic>> _serieB;
  late List<Map<String, dynamic>> _mobilier;
  late List<Map<String, dynamic>> _sonorisation;
  late List<Map<String, dynamic>> _electrique;
  late List<Map<String, dynamic>> _bureauEquip;
  late List<Map<String, dynamic>> _rolling;
  late List<Map<String, dynamic>> _foncier;
  late List<Map<String, dynamic>> _immobilier;
  late List<Map<String, dynamic>> _mosquesSitu;
  late List<Map<String, dynamic>> _makarantas;
  late List<Map<String, dynamic>> _finInterne;
  late List<Map<String, dynamic>> _finExterne;
  late List<Map<String, dynamic>> _depensesA;
  late List<Map<String, dynamic>> _depensesB;

  String _t(String key) => AppTranslations.get(key, widget.locale);

  String _tabLabel(String id) {
    final l = widget.locale;
    const labels = {
      'ar': {
        'structure': 'I. الهيكلة واللجان',
        'predication': 'II. الدعوة والوعظ',
        'equipement': 'III-V. التجهيزات والمركبات',
        'patrimoine': 'VI-VIII. العقارات والمساجد',
        'makaranta': 'X. مدارس القرآن',
        'finances': 'VII. الوضع المالي',
        'bilan': 'VIII-IX. الشراكات والتقييم',
      },
      'fr': {
        'structure': 'I. Structure & Commissions',
        'predication': 'II. Prédication',
        'equipement': 'III-V. Équipements & Véhicules',
        'patrimoine': 'VI-VIII. Foncier & Mosquées',
        'makaranta': 'X. Écoles Makaranta',
        'finances': 'VII. Situation Financière',
        'bilan': 'VIII-IX. Partenariat & Bilan',
      },
      'ha': {
        'structure': 'I. Tsari da Kwamitoci',
        'predication': 'II. Wa\'azi da Da\'awa',
        'equipement': 'III-V. Kayan Aiki da Motoci',
        'patrimoine': 'VI-VIII. Filaye da Masallatai',
        'makaranta': 'X. Makarantun Makaranta',
        'finances': 'VII. Yanayin Kudi',
        'bilan': 'VIII-IX. Hulda da Kimantawa',
      },
    };
    return labels[l]?[id] ?? labels['fr']![id]!;
  }

  void _initDefaultFormArrays() {
    _reunions = [
      {'id': 'r1', 'label': 'Réunions ordinaires / اجتماعات عادية', 'y2025': 0, 'y2026': 0},
      {'id': 'r2', 'label': 'Réunions extraordinaires / اجتماعات استثنائية', 'y2025': 0, 'y2026': 0},
    ];
    _commissions = [
      {'id': 'c1', 'label': 'Conseil des oulémas / مجلس العلماء', 'y2025': 0, 'y2026': 0},
      {'id': 'c2', 'label': 'Cellule AGAJI / خلية التنظيم والأمن', 'y2025': 0, 'y2026': 0},
      {'id': 'c3', 'label': 'Mobilisation des ressources / تعبئة الموارد', 'y2025': 0, 'y2026': 0},
      {'id': 'c4', 'label': 'Arbitrage & réconciliation / الصلح والتحكيم', 'y2025': 0, 'y2026': 0},
      {'id': 'c5', 'label': 'Commission restauration / الإطعام', 'y2025': 0, 'y2026': 0},
      {'id': 'c6', 'label': 'Commission accueil / الاستقبال', 'y2025': 0, 'y2026': 0},
      {'id': 'c7', 'label': 'Commission hébergement / الإيواء', 'y2025': 0, 'y2026': 0},
      {'id': 'c8', 'label': 'Infrastructures & Waqf / البنية والوقف', 'y2025': 0, 'y2026': 0},
      {'id': 'c9', 'label': 'Présidents d\'honneur / رؤساء شرفيون', 'y2025': 0, 'y2026': 0},
      {'id': 'c10', 'label': 'Conseillers / مستشارون', 'y2025': 0, 'y2026': 0},
      {'id': 'c11', 'label': 'Autres / أخرى', 'y2025': 0, 'y2026': 0},
    ];
    _preachers = [
      {'id': 'p1', 'label': 'Qualifiés prêches locaux', 'y2025': 0, 'y2026': 0},
      {'id': 'p2', 'label': 'Qualifiés Wa\'azin Jaha', 'y2025': 0, 'y2026': 0},
      {'id': 'p3', 'label': 'Qualifiés Wa\'azin Kassa', 'y2025': 0, 'y2026': 0},
      {'id': 'p4', 'label': 'Alaramma', 'y2025': 0, 'y2026': 0},
    ];
    _serieA = [
      {'id': 'sa1', 'label': 'Tournée de prêche (zagayawa)', 'y2025': 0, 'y2026': 0},
      {'id': 'sa2', 'label': 'Prêche de coalition (hadin guywa)', 'y2025': 0, 'y2026': 0},
      {'id': 'sa3', 'label': 'Wa\'azin Jaha', 'y2025': 0, 'y2026': 0},
      {'id': 'sa4', 'label': 'Wa\'azin Kassa', 'y2025': 0, 'y2026': 0},
      {'id': 'sa5', 'label': 'Sortie de prêche (fita)', 'y2025': 0, 'y2026': 0},
      {'id': 'sa6', 'label': 'Séminaire (daura)', 'y2025': 0, 'y2026': 0},
    ];
    _serieB = [
      {'id': 'sb1', 'label': 'Walima', 'y2025': 0, 'y2026': 0},
      {'id': 'sb2', 'label': 'Conférence (Mohaddara)', 'y2025': 0, 'y2026': 0},
      {'id': 'sb3', 'label': 'Invitation (Gayyata)', 'y2025': 0, 'y2026': 0},
      {'id': 'sb4', 'label': 'Prêche radio', 'y2025': 0, 'y2026': 0},
      {'id': 'sb5', 'label': 'Cours (karatun litattafai)', 'y2025': 0, 'y2026': 0},
    ];
    _mobilier = [
      {'id': 'm1', 'label': 'Podium', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'm2', 'label': 'Banc', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'm3', 'label': 'Chaise', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'm4', 'label': 'Salon', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'm5', 'label': 'Table', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'm6', 'label': 'Nattes', 'etat': '', 'y2025': 0, 'y2026': 0},
    ];
    _sonorisation = [
      {'id': 'so1', 'label': 'Haut-parleur', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'so2', 'label': 'Microphone', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'so3', 'label': 'Amplificateur', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'so4', 'label': 'Radio', 'etat': '', 'y2025': 0, 'y2026': 0},
    ];
    _electrique = [
      {'id': 'el1', 'label': 'Groupe électrogène', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'el2', 'label': 'Rallonge', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'el3', 'label': 'Poteau électrique', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'el4', 'label': 'Câble électrique', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'el5', 'label': 'Ampoule / Lampadaire', 'etat': '', 'y2025': 0, 'y2026': 0},
    ];
    _bureauEquip = [
      {'id': 'bu1', 'label': 'Ordinateur', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'bu2', 'label': 'Imprimante', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'bu3', 'label': 'Armoire', 'etat': '', 'y2025': 0, 'y2026': 0},
      {'id': 'bu4', 'label': 'Bureau & Chaises', 'etat': '', 'y2025': 0, 'y2026': 0},
    ];
    _rolling = [
      {'id': 'ro1', 'designation': 'Voiture N°1', 'marque': '', 'etat': '', 'dateAcq': ''},
      {'id': 'ro2', 'designation': 'Voiture N°2', 'marque': '', 'etat': '', 'dateAcq': ''},
      {'id': 'ro3', 'designation': 'Moto', 'marque': '', 'etat': '', 'dateAcq': ''},
      {'id': 'ro4', 'designation': 'Tricycle / Vélo', 'marque': '', 'etat': '', 'dateAcq': ''},
    ];
    _foncier = [
      {'id': 'f1', 'label': 'Parcelle', 'y2025': 0, 'y2026': 0},
      {'id': 'f2', 'label': 'Champ', 'y2025': 0, 'y2026': 0},
      {'id': 'f3', 'label': 'Jardin', 'y2025': 0, 'y2026': 0},
      {'id': 'f4', 'label': 'Terrain grandes prières', 'y2025': 0, 'y2026': 0},
    ];
    _immobilier = [
      {'id': 'im1', 'label': 'Maison / Villa', 'y2025': 0, 'y2026': 0},
      {'id': 'im2', 'label': 'Boutique / Magasin', 'y2025': 0, 'y2026': 0},
      {'id': 'im3', 'label': 'Kiosque / Fontaine', 'y2025': 0, 'y2026': 0},
    ];
    _mosquesSitu = [
      {
        'id': 'ms1',
        'localite': '',
        'daily2025': {'dur': 0, 'semiDur': 0, 'banco': 0, 'tole': 0, 'tiges': 0},
        'friday2026': {'dur': 0, 'semiDur': 0, 'banco': 0, 'tole': 0, 'tiges': 0},
      },
    ];
    _makarantas = [
      {
        'id': 'mk1',
        'name': '',
        'createdAt': '',
        'agrement': 'OUI',
        'teachers': 0,
        'classes': 0,
        'nature': '',
        'boys2026': 0,
        'girls2026': 0,
        'sabka2024G': 0,
        'sabka2024F': 0,
        'sabka2025G': 0,
        'sabka2025F': 0,
        'sabka2026G': 0,
        'sabka2026F': 0,
      },
    ];
    _finInterne = [
      {'id': 'fi1', 'label': 'Cotisation', 'y2025': 0, 'y2026': 0},
      {'id': 'fi2', 'label': 'AGR', 'y2025': 0, 'y2026': 0},
      {'id': 'fi3', 'label': 'Activités agricoles', 'y2025': 0, 'y2026': 0},
      {'id': 'fi4', 'label': 'Collecte de peaux', 'y2025': 0, 'y2026': 0},
    ];
    _finExterne = [
      {'id': 'fe1', 'label': 'Quêtes', 'y2025': 0, 'y2026': 0},
      {'id': 'fe2', 'label': 'Zakat', 'y2025': 0, 'y2026': 0},
      {'id': 'fe3', 'label': 'Don', 'y2025': 0, 'y2026': 0},
      {'id': 'fe4', 'label': 'Subvention', 'y2025': 0, 'y2026': 0},
    ];
    _depensesA = [
      {'id': 'da1', 'label': 'Prêche (carburant, restauration...)', 'y2025': 0, 'y2026': 0},
      {'id': 'da2', 'label': 'Mission / déplacement', 'y2025': 0, 'y2026': 0},
      {'id': 'da3', 'label': 'Aide sociale', 'y2025': 0, 'y2026': 0},
      {'id': 'da4', 'label': 'Rémunération / gratification', 'y2025': 0, 'y2026': 0},
      {'id': 'da5', 'label': 'Appui aux oulémas et AGAJI', 'y2025': 0, 'y2026': 0},
    ];
    _depensesB = [
      {'id': 'db1', 'label': 'Fonctionnement (bureau, eau, élec...)', 'y2025': 0, 'y2026': 0},
      {'id': 'db2', 'label': 'Équipement / Infrastructures', 'y2025': 0, 'y2026': 0},
      {'id': 'db3', 'label': 'Organisation des réunions', 'y2025': 0, 'y2026': 0},
    ];
  }

  @override
  void initState() {
    super.initState();
    _isAdmin = (widget.session['role']?.toString().toUpperCase() ?? '') == 'ADMIN';
    _initDefaultFormArrays();
    _loadBilan();
  }

  @override
  void dispose() {
    _sectionCtrl.dispose();
    _faitACtrl.dispose();
    _relAuthoritiesCtrl.dispose();
    _relOngCtrl.dispose();
    _pointsFortsCtrl.dispose();
    _pointsAmeliorerCtrl.dispose();
    super.dispose();
  }

  int _asInt(dynamic v) {
    if (v is int) return v;
    if (v is num) return v.toInt();
    return int.tryParse(v?.toString() ?? '') ?? 0;
  }

  int _sumYearRows(dynamic raw, {String field = 'y2026'}) {
    if (raw is List) {
      int total = 0;
      for (final item in raw) {
        if (item is Map) {
          total += _asInt(item[field]);
        }
      }
      return total;
    }
    if (raw is Map) {
      return _asInt(raw['total2026'] ?? raw[field] ?? raw['amount']);
    }
    return 0;
  }

  int _sumMosques(dynamic raw) {
    if (raw is List) {
      int total = 0;
      for (final item in raw) {
        if (item is Map) {
          final f26 = item['friday2026'];
          if (f26 is Map) {
            total += _asInt(f26['dur']) +
                _asInt(f26['semiDur']) +
                _asInt(f26['banco']) +
                _asInt(f26['tole']) +
                _asInt(f26['tiges']);
          }
        }
      }
      return total;
    }
    if (raw is Map) {
      return _asInt(raw['total2026'] ?? raw['y2026']);
    }
    return 0;
  }

  int _sumStudents(dynamic raw) {
    if (raw is List) {
      int total = 0;
      for (final item in raw) {
        if (item is Map) {
          total += _asInt(item['boys2026']) + _asInt(item['girls2026']);
        }
      }
      return total;
    }
    if (raw is Map) {
      return _asInt(raw['students2026'] ?? raw['y2026']);
    }
    return 0;
  }

  List<Map<String, dynamic>> _parseRowList(
    dynamic raw,
    List<Map<String, dynamic>> fallback,
  ) {
    if (raw is List && raw.isNotEmpty) {
      return raw.map((e) => Map<String, dynamic>.from(e as Map)).toList();
    }
    return fallback.map((e) => Map<String, dynamic>.from(e)).toList();
  }

  Future<void> _loadBilan() async {
    setState(() {
      _loading = true;
      _syncError = null;
    });
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);

    // Retry syncing any offline-pending local fiches first
    final existingCached = (box.get(_cacheKey) as List?) ?? [];
    final pendingLocal = existingCached
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .where((e) => e['offlinePending'] == true)
        .toList();

    for (final p in pendingLocal) {
      try {
        final uploadBody = Map<String, dynamic>.from(p);
        final rawId = (uploadBody['id'] ?? '').toString();
        if (rawId.startsWith('local_')) uploadBody.remove('id');
        uploadBody.remove('offlinePending');
        await ManaraAuthHttp.post('/api/bilan-2026', uploadBody);
      } catch (_) {
        // Keep in cache if still offline
      }
    }

    try {
      final res = await ManaraAuthHttp.get('/api/bilan-2026');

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
          _syncError = null;
          _loading = false;
          if (!_isAdmin && _userVillage != null && _userVillage!.isNotEmpty) {
            _sectionCtrl.text = _userVillage!;
          }
        });
        return;
      } else if (res.statusCode == 401) {
        _syncError = _t('sessionExpired');
      } else {
        _syncError = 'HTTP ${res.statusCode}';
      }
    } catch (_) {
      _syncError = _t('syncFailed');
    }

    final cached = (box.get(_cacheKey) as List?) ??
        (box.get('bilan_fiches_2026') as List?) ??
        [];
    final parsedCached = <Map<String, dynamic>>[];
    for (final e in cached) {
      if (e is Map) {
        parsedCached.add(Map<String, dynamic>.from(e));
      }
    }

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

  void _resetForm() {
    setState(() {
      _editingId = null;
      _activeTab = 'structure';
      _sectionCtrl.text = (!_isAdmin && _userVillage != null) ? _userVillage! : '';
      _faitACtrl.text = 'Maradi';
      _relAuthoritiesCtrl.clear();
      _relOngCtrl.clear();
      _pointsFortsCtrl.clear();
      _pointsAmeliorerCtrl.clear();
      _initDefaultFormArrays();
    });
  }

  void _editFiche(Map<String, dynamic> f) {
    _initDefaultFormArrays();
    setState(() {
      _editingId = f['id']?.toString();
      _sectionCtrl.text = f['sectionName']?.toString() ?? '';
      _faitACtrl.text = f['faitA']?.toString() ?? 'Maradi';
      _relAuthoritiesCtrl.text = f['relAuthorities']?.toString() ?? '';
      _relOngCtrl.text = f['relOng']?.toString() ?? '';
      _pointsFortsCtrl.text = f['pointsForts']?.toString() ?? '';
      _pointsAmeliorerCtrl.text = f['pointsAmeliorer']?.toString() ?? '';

      _reunions = _parseRowList(f['reunions'], _reunions);
      _commissions = _parseRowList(f['commissions'], _commissions);
      _preachers = _parseRowList(f['preachers'], _preachers);
      _serieA = _parseRowList(f['serieA'], _serieA);
      _serieB = _parseRowList(f['serieB'], _serieB);
      _mobilier = _parseRowList(f['mobilier'], _mobilier);
      _sonorisation = _parseRowList(f['sonorisation'], _sonorisation);
      _electrique = _parseRowList(f['electrique'], _electrique);
      _bureauEquip = _parseRowList(f['bureauEquip'], _bureauEquip);
      _rolling = _parseRowList(f['rolling'], _rolling);
      _foncier = _parseRowList(f['foncier'], _foncier);
      _immobilier = _parseRowList(f['immobilier'], _immobilier);
      _mosquesSitu = _parseRowList(f['mosquesSitu'], _mosquesSitu);
      _makarantas = _parseRowList(f['makarantas'], _makarantas);
      _finInterne = _parseRowList(f['finInterne'], _finInterne);
      _finExterne = _parseRowList(f['finExterne'], _finExterne);
      _depensesA = _parseRowList(f['depensesA'], _depensesA);
      _depensesB = _parseRowList(f['depensesB'], _depensesB);

      _mode = 'form';
    });
  }

  Future<void> _deleteFiche(String id) async {
    try {
      final res = await ManaraAuthHttp.delete(
        '/api/bilan-2026?id=${Uri.encodeComponent(id)}',
      );
      if (res.statusCode == 200) {
        await _loadBilan();
        return;
      }
    } catch (_) {
      // Remove locally if offline
    }
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);
    final updated = List<Map<String, dynamic>>.from(_fiches)
      ..removeWhere((e) => e['id']?.toString() == id);
    await box.put(_cacheKey, updated);
    if (mounted) {
      setState(() => _fiches = updated);
    }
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
      'villages': [
        {
          'id': 'v1',
          'localite': section,
          'dateSetup': '',
          'members': 0,
          'presidentContact': '',
        },
      ],
      'reunions': _reunions,
      'commissions': _commissions,
      'preachers': _preachers,
      'serieA': _serieA,
      'serieB': _serieB,
      'mobilier': _mobilier,
      'sonorisation': _sonorisation,
      'electrique': _electrique,
      'bureauEquip': _bureauEquip,
      'rolling': _rolling,
      'foncier': _foncier,
      'immobilier': _immobilier,
      'mosquesSitu': _mosquesSitu,
      'makarantas': _makarantas,
      'finInterne': _finInterne,
      'finExterne': _finExterne,
      'depensesA': _depensesA,
      'depensesB': _depensesB,
      'relAuthorities': _relAuthoritiesCtrl.text.trim(),
      'relOng': _relOngCtrl.text.trim(),
      'pointsForts': _pointsFortsCtrl.text.trim(),
      'pointsAmeliorer': _pointsAmeliorerCtrl.text.trim(),
    };
    if (_editingId != null) {
      payload['id'] = _editingId;
    }

    final box = Hive.box(OfflineSyncEngine.cacheBoxName);
    bool synced = false;
    String? errMsg;

    try {
      final res = await ManaraAuthHttp.post('/api/bilan-2026', payload);
      if (res.statusCode == 200 || res.statusCode == 201) {
        synced = true;
      } else if (res.statusCode == 401) {
        errMsg = _t('sessionExpired');
      } else {
        try {
          final body = jsonDecode(res.body);
          errMsg = (body is Map && body['error'] != null)
              ? body['error'].toString()
              : 'HTTP ${res.statusCode}';
        } catch (_) {
          errMsg = 'HTTP ${res.statusCode}';
        }
      }
    } catch (_) {
      synced = false;
      errMsg = _t('syncFailed');
    }

    if (!synced) {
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
          _syncError = errMsg;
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
        content: Text(
          synced ? _t('bilanSaved') : (errMsg ?? _t('savedOfflinePending')),
          style: const TextStyle(fontWeight: FontWeight.bold),
        ),
        backgroundColor: synced ? ManaraColors.emerald : const Color(0xFFD97706),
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
        backgroundColor: ManaraColors.bgDeep,
        appBar: AppBar(
          backgroundColor: const Color(0xFF09101D),
          surfaceTintColor: Colors.transparent,
          title: Text(
            _t('bilanTitle'),
            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16.5),
          ),
          actions: [
            if (_mode == 'display')
              IconButton(
                tooltip: _t('bilanModeAdd'),
                icon: const Icon(Icons.add_circle_outline_rounded, color: ManaraColors.emeraldBright),
                onPressed: () {
                  _resetForm();
                  setState(() => _mode = 'form');
                },
              ),
            IconButton(
              icon: const Icon(Icons.refresh_rounded),
              onPressed: _loadBilan,
            ),
          ],
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator(color: ManaraColors.emerald))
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
      margin: const EdgeInsets.fromLTRB(16, 10, 16, 6),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: _isOffline
            ? ManaraColors.gold.withValues(alpha: 0.12)
            : ManaraColors.emerald.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: _isOffline
              ? ManaraColors.gold.withValues(alpha: 0.35)
              : ManaraColors.emerald.withValues(alpha: 0.35),
        ),
      ),
      child: Row(
        children: [
          Icon(
            _isOffline ? Icons.cloud_off_rounded : Icons.cloud_done_rounded,
            size: 18,
            color: _isOffline ? const Color(0xFFFBBF24) : ManaraColors.emeraldBright,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              _isOffline
                  ? '$label (${_syncError ?? "Offline Cache"})'
                  : label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: _isOffline ? const Color(0xFFFBBF24) : ManaraColors.emeraldBright,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModeToggle() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 5),
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: ManaraColors.surface,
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
          color: active ? ManaraColors.emerald : Colors.transparent,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 16, color: active ? Colors.black : Colors.white70),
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
    );
  }

  Widget _buildDisplayMode() {
    int totalMosques = 0;
    int totalStudents = 0;
    int totalRecettes = 0;
    int totalDepenses = 0;

    for (final f in _fiches) {
      totalMosques += _sumMosques(f['mosquesSitu']);
      totalStudents += _sumStudents(f['makarantas']);
      totalRecettes += _sumYearRows(f['finInterne']) + _sumYearRows(f['finExterne']);
      totalDepenses += _sumYearRows(f['depensesA']) + _sumYearRows(f['depensesB']);
    }
    final soldeNet = totalRecettes - totalDepenses;
    final list = _filteredFiches;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            _kpiTile(_t('mosques2026'), '$totalMosques', ManaraColors.emeraldBright),
            const SizedBox(width: 10),
            _kpiTile(_t('students2026'), '$totalStudents', ManaraColors.sky),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            _kpiTile(_t('recettes2026'), '$totalRecettes F', const Color(0xFFFBBF24)),
            const SizedBox(width: 10),
            _kpiTile(_t('depenses2026'), '$totalDepenses F', const Color(0xFFFB7185)),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            _kpiTile(
              'Solde Net',
              '$soldeNet F',
              soldeNet >= 0 ? ManaraColors.teal : const Color(0xFFF43F5E),
            ),
            const SizedBox(width: 10),
            _kpiTile('Villages / Fiches', '${_fiches.length}', const Color(0xFFC084FC)),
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
            padding: const EdgeInsets.all(26),
            decoration: BoxDecoration(
              color: ManaraColors.surface,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: Colors.white.withValues(alpha: 0.07)),
            ),
            child: Column(
              children: [
                const Icon(Icons.assignment_outlined, size: 42, color: Colors.white38),
                const SizedBox(height: 10),
                Text(
                  _t('subBilan'),
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white60, fontSize: 13),
                ),
                const SizedBox(height: 14),
                FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: ManaraColors.emerald,
                    foregroundColor: Colors.black,
                  ),
                  onPressed: () {
                    _resetForm();
                    setState(() => _mode = 'form');
                  },
                  icon: const Icon(Icons.add_rounded, size: 18),
                  label: Text(
                    _t('bilanModeAdd'),
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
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
        padding: const EdgeInsets.all(13),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              color.withValues(alpha: 0.14),
              ManaraColors.surface,
            ],
          ),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: color.withValues(alpha: 0.28)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 11),
            ),
            const SizedBox(height: 5),
            Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: color,
                fontSize: 17,
                fontWeight: FontWeight.w900,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFicheCard(Map<String, dynamic> f) {
    final mosquesCount = _sumMosques(f['mosquesSitu']);
    final studentsCount = _sumStudents(f['makarantas']);
    final reunionsCount = _sumYearRows(f['reunions']);
    final recettes = _sumYearRows(f['finInterne']) + _sumYearRows(f['finExterne']);
    final depenses = _sumYearRows(f['depensesA']) + _sumYearRows(f['depensesB']);
    final isOfflinePending = f['offlinePending'] == true;
    final id = f['id']?.toString() ?? '';

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: ManaraColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isOfflinePending
              ? ManaraColors.gold.withValues(alpha: 0.4)
              : ManaraColors.emerald.withValues(alpha: 0.28),
        ),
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
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Icon(
                  Icons.location_city_rounded,
                  color: ManaraColors.emeraldBright,
                  size: 18,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      f['sectionName']?.toString() ?? 'Section',
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                        color: Colors.white,
                      ),
                    ),
                    Text(
                      'Fait à ${f['faitA'] ?? "Maradi"}',
                      style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11.5),
                    ),
                  ],
                ),
              ),
              if (isOfflinePending)
                const Padding(
                  padding: EdgeInsets.only(right: 4),
                  child: Icon(Icons.cloud_upload_outlined, color: Color(0xFFFBBF24), size: 18),
                ),
              IconButton(
                icon: const Icon(Icons.edit_outlined, color: ManaraColors.emeraldBright, size: 19),
                onPressed: () => _editFiche(f),
              ),
              if (id.isNotEmpty)
                IconButton(
                  icon: const Icon(Icons.delete_outline_rounded, color: Color(0xFFFB7185), size: 19),
                  onPressed: () => _deleteFiche(id),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              _chip('Mosquées: $mosquesCount', ManaraColors.emeraldBright),
              _chip('Élèves: $studentsCount', ManaraColors.sky),
              _chip('Réunions: $reunionsCount', const Color(0xFFC084FC)),
              _chip('Recettes: $recettes F', const Color(0xFFFBBF24)),
              _chip('Dépenses: $depenses F', const Color(0xFFFB7185)),
            ],
          ),
          if ((f['pointsForts'] ?? '').toString().isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              f['pointsForts'].toString(),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: Colors.white70, fontSize: 12),
            ),
          ],
        ],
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
        style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w700),
      ),
    );
  }

  Widget _buildFormMode() {
    final villageLocked = !_isAdmin && _userVillage != null && _userVillage!.isNotEmpty;
    const tabs = [
      {'id': 'structure', 'icon': Icons.account_tree_rounded},
      {'id': 'predication', 'icon': Icons.campaign_rounded},
      {'id': 'equipement', 'icon': Icons.inventory_2_rounded},
      {'id': 'patrimoine', 'icon': Icons.mosque_rounded},
      {'id': 'makaranta', 'icon': Icons.school_rounded},
      {'id': 'finances', 'icon': Icons.payments_rounded},
      {'id': 'bilan', 'icon': Icons.handshake_rounded},
    ];

    return Column(
      children: [
        // 7 Web-matching Section Tabs
        SizedBox(
          height: 50,
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            itemCount: tabs.length,
            itemBuilder: (_, idx) {
              final t = tabs[idx];
              final id = t['id'] as String;
              final active = _activeTab == id;
              return GestureDetector(
                onTap: () => setState(() => _activeTab = id),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  margin: const EdgeInsets.only(right: 8),
                  padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 6),
                  decoration: BoxDecoration(
                    color: active
                        ? ManaraColors.emerald
                        : ManaraColors.surface,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                      color: active
                          ? ManaraColors.emeraldBright
                          : Colors.white.withValues(alpha: 0.08),
                    ),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        t['icon'] as IconData,
                        size: 15,
                        color: active ? Colors.black : ManaraColors.emeraldBright,
                      ),
                      const SizedBox(width: 6),
                      Text(
                        _tabLabel(id),
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: active ? Colors.black : Colors.white70,
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              // Village & City Header Card
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: ManaraColors.surface,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
                ),
                child: Column(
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
                    const SizedBox(height: 10),
                    TextField(
                      controller: _faitACtrl,
                      style: const TextStyle(color: Colors.white),
                      decoration: manaraFieldDecoration(
                        _t('faitALabel'),
                        icon: Icons.place_outlined,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              _buildActiveTabContent(),
              const SizedBox(height: 18),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: ManaraColors.emerald,
                  foregroundColor: Colors.black,
                  minimumSize: const Size.fromHeight(52),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                ),
                onPressed: _submitting ? null : _submitFiche,
                icon: _submitting
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black),
                      )
                    : const Icon(Icons.cloud_upload_rounded),
                label: Text(
                  _t('submitBilan'),
                  style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 14.5),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildActiveTabContent() {
    switch (_activeTab) {
      case 'structure':
        return Column(
          children: [
            _buildYearRowsCard('I.2 Réunions (N-1 vs N)', _reunions),
            const SizedBox(height: 14),
            _buildYearRowsCard('I.3 Commissions spécifiques (Effectifs)', _commissions),
          ],
        );
      case 'predication':
        return Column(
          children: [
            _buildYearRowsCard('II.1 Prédicateurs & Alaramma', _preachers),
            const SizedBox(height: 14),
            _buildYearRowsCard('II.2 Activités Série A', _serieA),
            const SizedBox(height: 14),
            _buildYearRowsCard('II.3 Activités Série B', _serieB),
          ],
        );
      case 'equipement':
        return Column(
          children: [
            _buildYearRowsCard('III.1 Mobilier', _mobilier),
            const SizedBox(height: 14),
            _buildYearRowsCard('III.2 Matériel de sonorisation', _sonorisation),
            const SizedBox(height: 14),
            _buildYearRowsCard('III.3 Matériel électrique', _electrique),
            const SizedBox(height: 14),
            _buildYearRowsCard('IV. Équipement de bureau', _bureauEquip),
            const SizedBox(height: 14),
            _buildRollingCard(),
          ],
        );
      case 'patrimoine':
        return Column(
          children: [
            _buildYearRowsCard('VI. Situation foncière', _foncier),
            const SizedBox(height: 14),
            _buildYearRowsCard('VII. Situation immobilière', _immobilier),
            const SizedBox(height: 14),
            _buildMosquesSituCard(),
          ],
        );
      case 'makaranta':
        return _buildMakarantaCard();
      case 'finances':
        final rec = _sumYearRows(_finInterne) + _sumYearRows(_finExterne);
        final dep = _sumYearRows(_depensesA) + _sumYearRows(_depensesB);
        return Column(
          children: [
            Row(
              children: [
                _kpiTile('Total Recettes', '$rec F', ManaraColors.emeraldBright),
                const SizedBox(width: 10),
                _kpiTile('Total Dépenses', '$dep F', const Color(0xFFFB7185)),
              ],
            ),
            const SizedBox(height: 14),
            _buildYearRowsCard('VII.1 Ressources internes (FCFA)', _finInterne),
            const SizedBox(height: 14),
            _buildYearRowsCard('VII.2 Ressources externes (FCFA)', _finExterne),
            const SizedBox(height: 14),
            _buildYearRowsCard('VII.3 Dépenses Série A (FCFA)', _depensesA),
            const SizedBox(height: 14),
            _buildYearRowsCard('VII.4 Dépenses Série B (FCFA)', _depensesB),
          ],
        );
      case 'bilan':
      default:
        return Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: ManaraColors.surface,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
          ),
          child: Column(
            children: [
              TextField(
                controller: _relAuthoritiesCtrl,
                maxLines: 2,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration('VIII.1 Relations avec les autorités'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _relOngCtrl,
                maxLines: 2,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration('VIII.2 Relations avec les ONG / Associations'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _pointsFortsCtrl,
                maxLines: 3,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('pointsForts')),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _pointsAmeliorerCtrl,
                maxLines: 3,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration('IX.2 Points à améliorer / Difficultés'),
              ),
            ],
          ),
        );
    }
  }

  Widget _buildYearRowsCard(String title, List<Map<String, dynamic>> rows) {
    return Container(
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: ManaraColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: ManaraColors.emerald.withValues(alpha: 0.22)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 14,
              color: ManaraColors.emeraldBright,
            ),
          ),
          const SizedBox(height: 12),
          ...rows.map((row) {
            final yPrev = _asInt(row['y2025']);
            final yCurr = _asInt(row['y2026']);
            final diff = yCurr - yPrev;
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          (row['label'] ?? '').toString(),
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      Text(
                        diff >= 0 ? '+$diff' : '$diff',
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w800,
                          color: diff >= 0 ? ManaraColors.emeraldBright : const Color(0xFFFB7185),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      Expanded(
                        child: TextFormField(
                          key: ValueKey('${_editingId ?? "new"}_${row["id"]}_prev'),
                          initialValue: '$yPrev',
                          keyboardType: TextInputType.number,
                          style: const TextStyle(color: Colors.white, fontSize: 13),
                          decoration: manaraFieldDecoration('N-1'),
                          onChanged: (v) => setState(() => row['y2025'] = _asInt(v)),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextFormField(
                          key: ValueKey('${_editingId ?? "new"}_${row["id"]}_curr'),
                          initialValue: '$yCurr',
                          keyboardType: TextInputType.number,
                          style: const TextStyle(color: Colors.white, fontSize: 13),
                          decoration: manaraFieldDecoration('N'),
                          onChanged: (v) => setState(() => row['y2026'] = _asInt(v)),
                        ),
                      ),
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

  Widget _buildRollingCard() {
    return Container(
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: ManaraColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: ManaraColors.sky.withValues(alpha: 0.25)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'V. Matériel roulant (Véhicules & Motos)',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14, color: ManaraColors.sky),
          ),
          const SizedBox(height: 12),
          ..._rolling.map((ro) {
            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Row(
                children: [
                  Expanded(
                    flex: 2,
                    child: Text(
                      (ro['designation'] ?? '').toString(),
                      style: const TextStyle(color: Colors.white, fontSize: 12.5, fontWeight: FontWeight.w700),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    flex: 3,
                    child: TextFormField(
                      key: ValueKey('${_editingId ?? "new"}_${ro["id"]}_marque'),
                      initialValue: (ro['marque'] ?? '').toString(),
                      style: const TextStyle(color: Colors.white, fontSize: 12.5),
                      decoration: manaraFieldDecoration('Marque / État'),
                      onChanged: (v) => ro['marque'] = v,
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }

  Widget _buildMosquesSituCard() {
    return Container(
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: ManaraColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: ManaraColors.emerald.withValues(alpha: 0.28)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(
                child: Text(
                  'VIII. Situation des mosquées (Dur / Semi / Banco / Tôle)',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 13.5,
                    color: ManaraColors.emeraldBright,
                  ),
                ),
              ),
              TextButton.icon(
                onPressed: () {
                  setState(() {
                    _mosquesSitu.add({
                      'id': 'ms_${DateTime.now().millisecondsSinceEpoch}',
                      'localite': '',
                      'daily2025': {'dur': 0, 'semiDur': 0, 'banco': 0, 'tole': 0, 'tiges': 0},
                      'friday2026': {'dur': 0, 'semiDur': 0, 'banco': 0, 'tole': 0, 'tiges': 0},
                    });
                  });
                },
                icon: const Icon(Icons.add_rounded, size: 16),
                label: const Text('+ Localité', style: TextStyle(fontSize: 12)),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ..._mosquesSitu.map((ms) {
            final f26 = (ms['friday2026'] is Map)
                ? Map<String, dynamic>.from(ms['friday2026'] as Map)
                : <String, dynamic>{'dur': 0, 'semiDur': 0, 'banco': 0, 'tole': 0, 'tiges': 0};
            ms['friday2026'] = f26;
            return Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: ManaraColors.bgPrimary,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Column(
                children: [
                  TextFormField(
                    key: ValueKey('${_editingId ?? "new"}_${ms["id"]}_loc'),
                    initialValue: (ms['localite'] ?? '').toString(),
                    style: const TextStyle(color: Colors.white, fontSize: 13),
                    decoration: manaraFieldDecoration('Localité / Quartier'),
                    onChanged: (v) => ms['localite'] = v,
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      _miniNumField('${ms["id"]}_dur', 'Dur', f26, 'dur'),
                      const SizedBox(width: 6),
                      _miniNumField('${ms["id"]}_semi', 'Semi', f26, 'semiDur'),
                      const SizedBox(width: 6),
                      _miniNumField('${ms["id"]}_banco', 'Banco', f26, 'banco'),
                      const SizedBox(width: 6),
                      _miniNumField('${ms["id"]}_tole', 'Tôle', f26, 'tole'),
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

  Widget _miniNumField(String k, String label, Map<String, dynamic> map, String field) {
    return Expanded(
      child: TextFormField(
        key: ValueKey('${_editingId ?? "new"}_$k'),
        initialValue: '${_asInt(map[field])}',
        keyboardType: TextInputType.number,
        style: const TextStyle(color: Colors.white, fontSize: 12.5),
        decoration: manaraFieldDecoration(label),
        onChanged: (v) => setState(() => map[field] = _asInt(v)),
      ),
    );
  }

  Widget _buildMakarantaCard() {
    return Container(
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: ManaraColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: ManaraColors.sky.withValues(alpha: 0.28)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(
                child: Text(
                  'X. Écoles Coraniques (Makaranta)',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                    color: ManaraColors.sky,
                  ),
                ),
              ),
              TextButton.icon(
                onPressed: () {
                  setState(() {
                    _makarantas.add({
                      'id': 'mk_${DateTime.now().millisecondsSinceEpoch}',
                      'name': '',
                      'createdAt': '',
                      'agrement': 'OUI',
                      'teachers': 0,
                      'classes': 0,
                      'nature': '',
                      'boys2026': 0,
                      'girls2026': 0,
                      'sabka2024G': 0,
                      'sabka2024F': 0,
                      'sabka2025G': 0,
                      'sabka2025F': 0,
                      'sabka2026G': 0,
                      'sabka2026F': 0,
                    });
                  });
                },
                icon: const Icon(Icons.add_rounded, size: 16),
                label: const Text('+ École', style: TextStyle(fontSize: 12)),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ..._makarantas.map((mk) {
            return Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: ManaraColors.bgPrimary,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Column(
                children: [
                  TextFormField(
                    key: ValueKey('${_editingId ?? "new"}_${mk["id"]}_name'),
                    initialValue: (mk['name'] ?? '').toString(),
                    style: const TextStyle(color: Colors.white, fontSize: 13),
                    decoration: manaraFieldDecoration('Dénomination de l\'école'),
                    onChanged: (v) => mk['name'] = v,
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      _miniNumField('${mk["id"]}_tch', 'Enseign.', mk, 'teachers'),
                      const SizedBox(width: 6),
                      _miniNumField('${mk["id"]}_cls', 'Classes', mk, 'classes'),
                      const SizedBox(width: 6),
                      _miniNumField('${mk["id"]}_boys', 'Garçons', mk, 'boys2026'),
                      const SizedBox(width: 6),
                      _miniNumField('${mk["id"]}_girls', 'Filles', mk, 'girls2026'),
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
}
