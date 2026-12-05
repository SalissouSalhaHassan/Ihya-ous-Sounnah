import 'package:flutter/material.dart';
import '../../core/app_translations.dart';
import '../../core/offline_sync_engine.dart';
import '../shared/manara_widgets.dart';

class SyncHeaderBanner extends StatelessWidget {
  final String locale;
  final int pendingCount;
  final bool isSyncing;
  final VoidCallback onSync;

  const SyncHeaderBanner({
    super.key,
    required this.locale,
    required this.pendingCount,
    required this.isSyncing,
    required this.onSync,
  });

  String _t(String key) => AppTranslations.get(key, locale);

  @override
  Widget build(BuildContext context) {
    final hasPending = pendingCount > 0;
    final statusColor = hasPending ? const Color(0xFFF59E0B) : const Color(0xFF10B981);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 13),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.centerLeft,
          end: Alignment.centerRight,
          colors: [
            statusColor.withValues(alpha: 0.16),
            const Color(0xFF111C2E),
          ],
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: statusColor.withValues(alpha: 0.35)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(9),
            decoration: BoxDecoration(
              color: statusColor.withValues(alpha: 0.18),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              hasPending ? Icons.cloud_sync_rounded : Icons.cloud_done_rounded,
              color: statusColor,
              size: 22,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  _t('offlineMode'),
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 13,
                    color: Colors.white,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  hasPending
                      ? '${_t('pendingOperations')}: $pendingCount'
                      : _t('syncedReady'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: hasPending
                        ? const Color(0xFFFBBF24)
                        : const Color(0xFF6EE7B7),
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          FilledButton.icon(
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFF10B981),
              foregroundColor: Colors.black,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(13)),
            ),
            onPressed: isSyncing ? null : onSync,
            icon: isSyncing
                ? const SizedBox(
                    width: 14,
                    height: 14,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black),
                  )
                : const Icon(Icons.sync_rounded, size: 16),
            label: Text(
              _t('syncNow'),
              style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800),
            ),
          ),
        ],
      ),
    );
  }
}

class SyncScreenTab extends StatelessWidget {
  final String locale;
  final int pendingCount;
  final int cachedMosquesCount;
  final bool isSyncing;
  final VoidCallback onSync;

  const SyncScreenTab({
    super.key,
    required this.locale,
    required this.pendingCount,
    required this.cachedMosquesCount,
    required this.isSyncing,
    required this.onSync,
  });

  String _t(String key) => AppTranslations.get(key, locale);

  @override
  Widget build(BuildContext context) {
    final pendingItems = OfflineSyncEngine.getPendingItems();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SyncHeaderBanner(
          locale: locale,
          pendingCount: pendingCount,
          isSyncing: isSyncing,
          onSync: onSync,
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: Container(
                padding: const EdgeInsets.all(15),
                decoration: BoxDecoration(
                  color: ManaraColors.surface,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: ManaraColors.emerald.withValues(alpha: 0.25)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _t('cachedMosques'),
                      style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11.5),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '$cachedMosquesCount',
                      style: const TextStyle(
                        color: ManaraColors.emeraldBright,
                        fontSize: 22,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Container(
                padding: const EdgeInsets.all(15),
                decoration: BoxDecoration(
                  color: ManaraColors.surface,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(
                    color: (pendingCount > 0 ? ManaraColors.gold : ManaraColors.sky)
                        .withValues(alpha: 0.25),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _t('pendingOperations'),
                      style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11.5),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '$pendingCount',
                      style: TextStyle(
                        color: pendingCount > 0 ? const Color(0xFFFBBF24) : ManaraColors.sky,
                        fontSize: 22,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 18),
        Text(
          _t('pendingAuditTitle'),
          style: const TextStyle(
            fontWeight: FontWeight.w800,
            fontSize: 15,
            color: Colors.white,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          _t('pendingAuditDesc'),
          style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
        ),
        const SizedBox(height: 14),
        if (pendingItems.isEmpty)
          Container(
            padding: const EdgeInsets.all(26),
            decoration: BoxDecoration(
              color: ManaraColors.surface,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: Colors.white.withValues(alpha: 0.07)),
            ),
            child: Column(
              children: [
                const Icon(
                  Icons.verified_rounded,
                  color: ManaraColors.emeraldBright,
                  size: 42,
                ),
                const SizedBox(height: 10),
                Text(
                  _t('pendingAuditEmpty'),
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white70, fontSize: 13),
                ),
              ],
            ),
          )
        else
          ...pendingItems.map((item) {
            return Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: ManaraColors.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: ManaraColors.gold.withValues(alpha: 0.3)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.schedule_send_rounded, color: Color(0xFFFBBF24), size: 22),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${item.entityType} • ${item.action.name.toUpperCase()}',
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 13.5,
                            color: Colors.white,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          item.createdAt.toLocal().toString().substring(0, 16),
                          style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                        ),
                      ],
                    ),
                  ),
                  Text(
                    _t('pendingStatus'),
                    style: const TextStyle(
                      color: Color(0xFFFBBF24),
                      fontSize: 11.5,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ],
              ),
            );
          }),
      ],
    );
  }
}
