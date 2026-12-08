"""The two long scripts run as pieces side by side (release.py, mkmap.py): {script: [(label, arguments)]}."""
SHARDS = {
    'saved.py': [('%d of 3' % i, ['--shard', '%d/3' % i]) for i in (1, 2, 3)],
    'harvest.py': [(p, ['--part', p]) for p in ('se', 'pp', 'rest')],
}
