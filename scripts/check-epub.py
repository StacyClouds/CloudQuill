"""Validates every EPUB the tests exported, with EPUBCheck (pip install epubcheck)."""
import glob, sys
import epubcheck

files = sorted(glob.glob('tests/out/*.epub'))
if not files:
    sys.exit('No EPUB files found. Run npm test first.')
failed = False
for f in files:
    result = epubcheck.EpubCheck(f)
    print(('valid   ' if result.valid else 'INVALID ') + f)
    for m in result.messages:
        print('   ', m)
    failed |= not result.valid
sys.exit(1 if failed else 0)
