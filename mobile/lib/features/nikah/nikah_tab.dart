import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:http/http.dart' as http;
import '../../core/app_config.dart';
import '../../core/app_translations.dart';
import '../../core/offline_sync_engine.dart';
import '../shared/manara_widgets.dart';

class NikahTab extends StatefulWidget {
  final String locale;
  final Map<String, dynamic> session;
  final Widget syncBanner;
  final TextEditingController groomController;
  final TextEditingController groomRepController;
  final TextEditingController brideController;
  final TextEditingController guardianController;
  final TextEditingController dowryController;
  final TextEditingController witness1Controller;
  final TextEditingController witness2Controller;
  final TextEditingController contractDateController;
  final TextEditingController imamNameController;
  final String brideMaritalStatus;
  final ValueChanged<String> onMaritalStatusChanged;
  final List<Map<String, dynamic>> cachedMosques;
  final String? selectedMosqueId;
  final ValueChanged<String?> onMosqueChanged;
  final Future<bool> Function() onSave;

  const NikahTab({
    super.key,
    required this.locale,
    required this.session,
    required this.syncBanner,
    required this.groomController,
    required this.groomRepController,
    required this.brideController,
    required this.guardianController,
    required this.dowryController,
    required this.witness1Controller,
    required this.witness2Controller,
    required this.contractDateController,
    required this.imamNameController,
    required this.brideMaritalStatus,
    required this.onMaritalStatusChanged,
    required this.cachedMosques,
    required this.selectedMosqueId,
    required this.onMosqueChanged,
    required this.onSave,
  });

  @override
  State<NikahTab> createState() => _NikahTabState();
}

class _NikahTabState extends State<NikahTab> {
  static const String _cacheKey = 'cached_marriages_v1';

  bool _showForm = false;
  bool _loading = true;
  bool _isSaving = false;
  bool _isOffline = false;
  String _searchQuery = '';
  List<Map<String, dynamic>> _serverContracts = [];

  String _t(String key) => AppTranslations.get(key, widget.locale);

  @override
  void initState() {
    super.initState();
    _loadContracts();
  }

  Future<void> _loadContracts() async {
    setState(() => _loading = true);
    final box = Hive.box(OfflineSyncEngine.cacheBoxName);
    final token = widget.session['accessToken']?.toString() ?? '';

    try {
      final res = await http
          .get(
            Uri.parse('${AppConfig.apiBaseUrl}/api/marriage'),
            headers: {
              'Authorization': 'Bearer $token',
              'Content-Type': 'application/json',
            },
          )
          .timeout(const Duration(seconds: 12));

      if (res.statusCode == 200) {
        final data = jsonDecode(res.body) as Map<String, dynamic>;
        final raw = (data['contracts'] as List?) ?? [];
        final parsed = raw
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();

        await box.put(_cacheKey, parsed);
        if (!mounted) return;
        setState(() {
          _serverContracts = parsed;
          _isOffline = false;
          _loading = false;
        });
        return;
      }
    } catch (_) {
      // Fallback to Hive cache below
    }

    final cached = (box.get(_cacheKey) as List?) ?? [];
    final parsedCached = cached
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();

    if (!mounted) return;
    setState(() {
      _serverContracts = parsedCached;
      _isOffline = true;
      _loading = false;
    });
  }

  String _resolveMosqueName(String? mosqueId) {
    if (mosqueId == null || mosqueId.isEmpty) return '';
    for (final m in widget.cachedMosques) {
      if (m['id']?.toString() == mosqueId) {
        final name = (m['name'] ?? '').toString();
        final city = (m['city'] ?? '').toString();
        return city.isNotEmpty ? '$name — $city' : name;
      }
    }
    return '';
  }

  /// Combine live/cached server contracts with any local offline-pending MARRIAGE items
  List<Map<String, dynamic>> get _allContracts {
    final pendingMarriages = OfflineSyncEngine.getPendingItems()
        .where((item) => item.entityType == 'MARRIAGE' || item.entityType == 'MARRIAGE_CONTRACT')
        .map((item) {
      final p = item.payload;
      final mosqueLabel = _resolveMosqueName(p['mosqueId']?.toString());
      return <String, dynamic>{
        'id': item.id,
        'contract_number': (p['contractNumber'] ?? 'LOCAL').toString(),
        'groom_full_name': (p['groomFullName'] ?? '').toString(),
        'bride_full_name': (p['brideFullName'] ?? '').toString(),
        'guardian_name': (p['guardianName'] ?? '').toString(),
        'guardian_relation': 'الولي',
        'witness1_name': (p['witness1Name'] ?? '').toString(),
        'witness2_name': (p['witness2Name'] ?? '').toString(),
        'dowry_amount': p['dowryAmount'] ?? 0,
        'dowry_status': (p['dowryStatus'] ?? 'PAID').toString(),
        'dowry_notes': (p['dowryNotes'] ?? '').toString(),
        'contract_date': (p['contractDate'] ?? '').toString(),
        'imam_display': (p['imamName'] ?? '').toString(),
        'mosque_display': mosqueLabel,
        'verification_token': '',
        'isOfflinePending': true,
      };
    }).toList();

    final normalizedServer = _serverContracts.map((c) {
      final mosqueMap = c['mosques'] is Map ? Map<String, dynamic>.from(c['mosques'] as Map) : null;
      final staffMap =
          c['mosque_staff'] is Map ? Map<String, dynamic>.from(c['mosque_staff'] as Map) : null;
      final mName = (mosqueMap?['name'] ?? '').toString();
      final mCity = (mosqueMap?['city'] ?? '').toString();
      final mosqueDisplay = mName.isNotEmpty
          ? (mCity.isNotEmpty ? '$mName — $mCity' : mName)
          : _resolveMosqueName(c['mosque_id']?.toString());

      return <String, dynamic>{
        ...c,
        'imam_display': (staffMap?['full_name'] ?? c['imam_name'] ?? '').toString(),
        'mosque_display': mosqueDisplay,
        'isOfflinePending': false,
      };
    }).toList();

    final combined = [...pendingMarriages, ...normalizedServer];
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return combined;

    return combined.where((c) {
      final groom = (c['groom_full_name'] ?? '').toString().toLowerCase();
      final bride = (c['bride_full_name'] ?? '').toString().toLowerCase();
      final num = (c['contract_number'] ?? '').toString().toLowerCase();
      final guard = (c['guardian_name'] ?? '').toString().toLowerCase();
      final mosque = (c['mosque_display'] ?? '').toString().toLowerCase();
      final date = (c['contract_date'] ?? '').toString().toLowerCase();
      return groom.contains(q) ||
          bride.contains(q) ||
          num.contains(q) ||
          guard.contains(q) ||
          mosque.contains(q) ||
          date.contains(q);
    }).toList();
  }

  Future<void> _handleSave() async {
    if (_isSaving) return;
    setState(() => _isSaving = true);
    try {
      final saved = await widget.onSave();
      if (saved && mounted) {
        // Auto-hide the add form and immediately reload & display the organized contracts list
        setState(() => _showForm = false);
        await _loadContracts();
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final contracts = _allContracts;

    return Column(
      children: [
        // Top Header Bar with Add / List Toggle & Refresh
        Container(
          margin: const EdgeInsets.fromLTRB(16, 12, 16, 6),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: [
                const Color(0xFFFB7185).withValues(alpha: 0.16),
                ManaraColors.surface,
              ],
            ),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: const Color(0xFFFB7185).withValues(alpha: 0.30)),
          ),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: const Color(0xFFFB7185).withValues(alpha: 0.18),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(Icons.favorite_rounded, color: Color(0xFFFB7185), size: 20),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _showForm ? _t('newNikah') : _t('contractsListTitle'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w800,
                        fontSize: 13.5,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      _isOffline
                          ? '${contracts.length} • Offline Cache'
                          : '${contracts.length} • ${_t('verifiedStatus')}',
                      style: TextStyle(
                        color: _isOffline ? const Color(0xFFFBBF24) : ManaraColors.emeraldBright,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
              if (!_showForm)
                IconButton(
                  icon: const Icon(Icons.refresh_rounded, color: Colors.white70, size: 20),
                  onPressed: _loadContracts,
                ),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: _showForm ? const Color(0xFF334155) : const Color(0xFFE11D48),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                onPressed: () => setState(() => _showForm = !_showForm),
                icon: Icon(
                  _showForm ? Icons.list_alt_rounded : Icons.add_rounded,
                  size: 16,
                ),
                label: Text(
                  _showForm ? _t('viewContractsBtn') : _t('addContractBtn'),
                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
        ),

        Expanded(
          child: _showForm ? _buildFormView(context) : _buildContractsListView(contracts),
        ),
      ],
    );
  }

  Widget _buildContractsListView(List<Map<String, dynamic>> contracts) {
    if (_loading) {
      return const Center(
        child: CircularProgressIndicator(color: Color(0xFFFB7185)),
      );
    }

    return RefreshIndicator(
      color: const Color(0xFFFB7185),
      onRefresh: _loadContracts,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 6, 16, 28),
        children: [
          TextField(
            onChanged: (v) => setState(() => _searchQuery = v),
            style: const TextStyle(color: Colors.white),
            decoration: manaraFieldDecoration(
              _t('searchHint'),
              icon: Icons.search_rounded,
            ),
          ),
          const SizedBox(height: 14),
          if (contracts.isEmpty)
            Container(
              padding: const EdgeInsets.all(28),
              decoration: BoxDecoration(
                color: ManaraColors.surface,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
              ),
              child: Column(
                children: [
                  const Icon(Icons.favorite_border_rounded, size: 44, color: Colors.white38),
                  const SizedBox(height: 12),
                  Text(
                    _t('noContractsYet'),
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
                  ),
                  const SizedBox(height: 16),
                  FilledButton.icon(
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFFE11D48),
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                    onPressed: () => setState(() => _showForm = true),
                    icon: const Icon(Icons.add_rounded, size: 18),
                    label: Text(
                      _t('addContractBtn'),
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ],
              ),
            )
          else
            ...contracts.map(_buildContractCard),
        ],
      ),
    );
  }

  Widget _buildContractCard(Map<String, dynamic> c) {
    final contractNumber = (c['contract_number'] ?? '').toString();
    final groom = (c['groom_full_name'] ?? '').toString();
    final bride = (c['bride_full_name'] ?? '').toString();
    final guardian = (c['guardian_name'] ?? '').toString();
    final guardianRel = (c['guardian_relation'] ?? '').toString();
    final witness1 = (c['witness1_name'] ?? '').toString();
    final witness2 = (c['witness2_name'] ?? '').toString();
    final dowry = (c['dowry_amount'] ?? 0).toString();
    final dowryStatus = (c['dowry_status'] ?? 'PAID').toString();
    final notes = (c['dowry_notes'] ?? '').toString();
    final date = (c['contract_date'] ?? '').toString();
    final mosque = (c['mosque_display'] ?? '').toString();
    final imam = (c['imam_display'] ?? '').toString();
    final token = (c['verification_token'] ?? '').toString();
    final isOfflinePending = c['isOfflinePending'] == true;

    final statusColor = isOfflinePending ? const Color(0xFFFBBF24) : ManaraColors.emeraldBright;

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFFFB7185).withValues(alpha: 0.08),
            ManaraColors.surface,
            const Color(0xFF0A111F),
          ],
        ),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
          color: isOfflinePending
              ? const Color(0xFFF59E0B).withValues(alpha: 0.45)
              : const Color(0xFFFB7185).withValues(alpha: 0.28),
          width: 1.15,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.28),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Card Top Header: Contract Number + Date + Status
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: Colors.black.withValues(alpha: 0.22),
              borderRadius: const BorderRadius.vertical(top: Radius.circular(21)),
              border: Border(
                bottom: BorderSide(color: Colors.white.withValues(alpha: 0.06)),
              ),
            ),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFB7185).withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFFFB7185).withValues(alpha: 0.35)),
                  ),
                  child: Text(
                    contractNumber.isNotEmpty ? contractNumber : 'NIKAH',
                    style: const TextStyle(
                      color: Color(0xFFFDA4AF),
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                if (date.isNotEmpty) ...[
                  const Icon(Icons.calendar_today_rounded, size: 12, color: Color(0xFF94A3B8)),
                  const SizedBox(width: 4),
                  Text(
                    date,
                    style: const TextStyle(
                      color: Color(0xFFCBD5E1),
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
                const Spacer(),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        isOfflinePending
                            ? Icons.schedule_rounded
                            : Icons.verified_rounded,
                        size: 12,
                        color: statusColor,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        isOfflinePending ? _t('pendingStatus') : _t('verifiedStatus'),
                        style: TextStyle(
                          color: statusColor,
                          fontSize: 10.5,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          // Body: Couple Highlight + Full Structured Details
          Padding(
            padding: const EdgeInsets.all(15),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Groom & Bride Row
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0B1322),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Colors.white.withValues(alpha: 0.06)),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _t('groomName'),
                              style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10.5),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              groom,
                              style: const TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.w900,
                                fontSize: 14,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Container(
                        margin: const EdgeInsets.symmetric(horizontal: 8),
                        padding: const EdgeInsets.all(7),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFB7185).withValues(alpha: 0.16),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.favorite_rounded,
                          color: Color(0xFFFB7185),
                          size: 16,
                        ),
                      ),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              _t('brideName'),
                              style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10.5),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              bride,
                              textAlign: TextAlign.end,
                              style: const TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.w900,
                                fontSize: 14,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 12),

                // Organized Full Contract Details
                if (mosque.isNotEmpty)
                  _detailRow(
                    Icons.mosque_rounded,
                    _t('mosquePlace'),
                    mosque,
                    ManaraColors.emeraldBright,
                  ),
                _detailRow(
                  Icons.shield_outlined,
                  _t('guardianName'),
                  guardianRel.isNotEmpty ? '$guardian ($guardianRel)' : guardian,
                  ManaraColors.sky,
                ),
                _detailRow(
                  Icons.payments_rounded,
                  _t('dowryAmount'),
                  '$dowry FCFA • $dowryStatus',
                  const Color(0xFFFBBF24),
                ),
                _detailRow(
                  Icons.groups_rounded,
                  _t('witnesses'),
                  [witness1, witness2].where((w) => w.isNotEmpty).join('  •  '),
                  const Color(0xFFC084FC),
                ),
                if (imam.isNotEmpty)
                  _detailRow(
                    Icons.verified_user_outlined,
                    _t('imamSign'),
                    imam,
                    ManaraColors.teal,
                  ),
                if (notes.isNotEmpty)
                  _detailRow(
                    Icons.notes_rounded,
                    _t('notesLabel'),
                    notes,
                    const Color(0xFF94A3B8),
                  ),
                if (token.isNotEmpty)
                  _detailRow(
                    Icons.qr_code_2_rounded,
                    _t('verificationCode'),
                    token,
                    ManaraColors.emeraldBright,
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _detailRow(IconData icon, String label, String value, Color accent) {
    if (value.trim().isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 7),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 15, color: accent),
          const SizedBox(width: 8),
          Text(
            '$label: ',
            style: const TextStyle(
              color: Color(0xFF94A3B8),
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFormView(BuildContext context) {
    final statusOptions = [
      ('CELIBATAIRE', _t('statusVirgin')),
      ('DIVORCEE', _t('statusDivorced')),
      ('VEUVE', _t('statusWidow')),
    ];

    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 6, 16, 28),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ManaraFormCard(
            title: _t('newNikah'),
            icon: Icons.favorite_rounded,
            accentColor: const Color(0xFFFB7185),
            children: [
              TextField(
                controller: widget.groomController,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration('${_t('groomName')} *', icon: Icons.person_outline),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: widget.brideController,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration('${_t('brideName')} *', icon: Icons.person_outline),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: widget.groomRepController,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('groomRep'), icon: Icons.badge_outlined),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: widget.guardianController,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration('${_t('guardianName')} *', icon: Icons.shield_outlined),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: widget.dowryController,
                keyboardType: TextInputType.number,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('dowryAmount'), icon: Icons.payments_outlined),
              ),
              const SizedBox(height: 12),
              Text(
                _t('witnesses'),
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.white70),
              ),
              const SizedBox(height: 6),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: widget.witness1Controller,
                      style: const TextStyle(color: Colors.white),
                      decoration: manaraFieldDecoration(_t('witness1')),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: TextField(
                      controller: widget.witness2Controller,
                      style: const TextStyle(color: Colors.white),
                      decoration: manaraFieldDecoration(_t('witness2')),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (widget.cachedMosques.isNotEmpty) ...[
                DropdownButtonFormField<String>(
                  initialValue: widget.cachedMosques
                          .any((m) => m['id']?.toString() == widget.selectedMosqueId)
                      ? widget.selectedMosqueId
                      : null,
                  decoration: manaraFieldDecoration(_t('mosquePlace'), icon: Icons.mosque_outlined),
                  dropdownColor: ManaraColors.surface,
                  items: widget.cachedMosques
                      .map((m) => DropdownMenuItem<String>(
                            value: m['id']?.toString(),
                            child: Text((m['name'] ?? 'مسجد').toString()),
                          ))
                      .toList(),
                  onChanged: widget.onMosqueChanged,
                ),
                const SizedBox(height: 12),
              ],
              TextField(
                controller: widget.contractDateController,
                readOnly: true,
                style: const TextStyle(color: Colors.white),
                onTap: () async {
                  final now = DateTime.now();
                  final picked = await showDatePicker(
                    context: context,
                    initialDate: DateTime.tryParse(widget.contractDateController.text) ?? now,
                    firstDate: DateTime(2020),
                    lastDate: DateTime(2035),
                  );
                  if (picked != null) {
                    widget.contractDateController.text = picked.toIso8601String().split('T')[0];
                  }
                },
                decoration: manaraFieldDecoration(_t('contractDate')).copyWith(
                  suffixIcon: const Icon(Icons.calendar_today, size: 18),
                ),
              ),
              const SizedBox(height: 12),
              Text(
                _t('maritalStatus'),
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.white70),
              ),
              const SizedBox(height: 6),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: statusOptions.map((opt) {
                  final selected = widget.brideMaritalStatus == opt.$1;
                  return ChoiceChip(
                    label: Text(opt.$2, style: const TextStyle(fontSize: 12)),
                    selected: selected,
                    selectedColor: const Color(0xFFE11D48).withValues(alpha: 0.25),
                    checkmarkColor: const Color(0xFFFB7185),
                    side: BorderSide(
                      color: selected ? const Color(0xFFE11D48) : Colors.white12,
                    ),
                    onSelected: (_) => widget.onMaritalStatusChanged(opt.$1),
                  );
                }).toList(),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: widget.imamNameController,
                style: const TextStyle(color: Colors.white),
                decoration: manaraFieldDecoration(_t('imamSign'), icon: Icons.draw_outlined),
              ),
              const SizedBox(height: 18),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFFE11D48),
                  foregroundColor: Colors.white,
                  minimumSize: const Size.fromHeight(50),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                onPressed: _isSaving ? null : _handleSave,
                icon: _isSaving
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : const Icon(Icons.verified_rounded),
                label: Text(
                  _t('saveAndSync'),
                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
