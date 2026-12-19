# Security

Report vulnerabilities privately to the maintainer with a minimal synthetic reproducer. Never attach private designs or credentials. Require reviewed pull requests and passing CI on main. Review dependency changes and pinned action updates.

Projects use strict versioned schemas, bounded values, UUID references and 128 components maximum. Project imports are capped at 8 MB and create new records. Power CSV is capped at 50 KB and 500 numeric rows. Text is rendered through React. CSV names are quoted and common formula prefixes escaped. Treat all imported data and spreadsheet exports as untrusted. CSP limits resource origins and disallows plugins. Inline styles are allowed. Storage is local and unencrypted. No authentication boundary exists between users sharing a browser profile. No independent security audit has been performed.
