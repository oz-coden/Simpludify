# Portable engine and independent package updates

Baseline: main at 064773d2e201dd92bb40ffe6b7d9126824953fd0. Branch: refactor/engine-core.

Core now owns synchronous execution, scene transitions, fixed steps and resource lifetimes. Runtime provides standard input, random streams, snapshots, replay and the aggregate portable API. Web continues to expose Game. Tilemaps copy structural grid sources across installations. The release planner keeps compatible lower bounds and requires selection of consumers when a range stops matching. The compatibility catalog handles historical exact dependencies and new caret ranges.

Checkpoint: the Grid patch dry run selected only Grid. The first check found import ordering and formatting issues during migration. Full validation and guide migration pending. No registry publication. Moving aggregate imports from Core to Runtime is a breaking change.
