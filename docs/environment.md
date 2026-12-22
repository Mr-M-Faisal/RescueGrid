# Windows readiness audit

22 December 2026, before initialization. Version targets are local project baselines. No system upgrades or separate database installations were needed.

| Component | Observed | Project target | Compatibility and action |
|---|---|---|---|
| Windows | 10 Pro 19045.7943 x64 | Windows x64 with PowerShell | Local development works. Check vendor support before any deployment. |
| CPU | Intel Core i7-6600U x64 | amd64 | Compatible. Restrict build workers to one. |
| Memory | 7.88 GiB visible, 1.31 GiB free | Enough headroom for Docker and Node | Limited. Keep research services stopped. |
| C drive | 13.80 GiB free | Space for Docker Desktop storage | Monitor Docker growth. No cleanup performed. |
| D drive | 7.21 GiB free | Workspace, npm cache and dependencies | Keep datasets and model downloads deferred. |
| Virtualization | Firmware flag reported false | Functional WSL2 | Docker Linux engine started. No firmware change needed. |
| Node.js | 24.21.0 | >=22.13 | Compatible |
| npm | 11.19.0 | 10+ | Compatible |
| Git | 2.55.0.windows.5 | 2.x | Compatible. Local main branch only. |
| Python | 3.14.3 | 3.11+ for generator | Generator verified. Research packages deferred. |
| pip | 25.3 | 23+ | Available via python -m pip |
| Docker Desktop | 4.100.0.246961 | Linux containers | Started existing installation |
| Docker Engine | 29.9.3 | 24+ | Compatible |
| Docker Compose | 5.7.1 | v2+ with --wait | Compatible |
| WSL | 3.0.5.0, kernel 6.18.58.1 | WSL2 | docker-desktop was the only listed distribution, initially stopped |
| Ports | 3000, 4000, 5432, 6379 | Free loopback listeners | No matching listeners at audit |

The selected folder was empty with no repository or package configuration. Docker's own managed storage is separate from D. The repository uses a project-local npm cache and an ignored environment file. No global tools, routing datasets or AI models were installed.
