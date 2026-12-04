# Every CLI and JSON option, model by model

One page for the options the Terminal takes and the options the run configuration (`strata-<model>.json`)
holds, sorted into the ones every model shares and the ones only some families accept.
It lists what the code at 0.2.24 (engine 0.1.72) accepts - read from the sources, not run. When a rule
lives in the code, the file is named so the page can be checked. If you just want to get serving,
[TERMINAL_LAUNCH.md](TERMINAL_LAUNCH.md) is the short way.

The places this page draws from: `terminal/strata_cli/launch/cmd.py` (the `strata launch` parser),
`terminal/strata_cli/launch/settings.py` (accepted values and defaults), `terminal/setup.py`
(the model catalog and the run-config writer), `terminal/serve/runconfig.py` (the settings the web page
and `strata profile set` may edit), `terminal/serve/server.py` (what the server reads at start).

## The model families

`strata launch --family NAME --model SIZE` picks one. The families and the engine each runs are the
catalog in `terminal/setup.py` (`MODELS`, `FAMILIES`, `OWN_PATH_FAMILIES`, `HY4_FAMILIES`,
`INKLING_FAMILIES`). `docs/MODELS.md` and [AI_REFERENCE.md](AI_REFERENCE.md) explain the models
themselves.

| `--family` | Model | Engine program | Run-config `arch` | Notes |
|---|---|---|---|---|
| `qwen` | Qwen3.8-Flash-Next (original) | `strata` (`component:strata-engine`) | `qwen4exp` | sizes Q2_0 … IQ3_S |
| `swift` | Swift 1.5 fine-tune | `strata` | `qwen4exp` | |
| `coder` | Qwen3.8-Flash-Next Coder | `strata` | `qwen4exp` | one size, IQ1_M; its own expert profile |
| `unsloth` | Unsloth's 1- to 8-bit files | `strata` | `qwen4exp` | UD-IQ1_M … Q8_0; GGUF-in-place modes |
| `gyro` | Gyro-S / Gyro-M quants | `strata` | `qwen4exp` | never a default; [GYRO.md](GYRO.md) |
| `nvfp4` | NVFP4 packs | `strata` | `qwen4exp` | NVIDIA only; [NVFP4.md](NVFP4.md) |
| `qwen36` | Qwen3.6-35B-A3B | `strata` (its `src/qwen35` path) | `qwen35moe` | no pack, no expert profile |
| `ornith` | Ornith-1.5-35B-A3B | `strata` (same path) | `qwen35moe` | same rules as `qwen36` |
| `hy4-flash` | Tencent Hy4-Flash (220B-A12B) | `strata-hy4` (`component:strata-hy4`) | `hy4flash` | own installer, Engram shard |
| `inkling-2-mini` | Inkling-2-Mini | `strata-inkling` (`component:strata-inkling`) | `inkling2_loop` | 1..64 slots; [INKLING_KV.md](INKLING_KV.md) |

Your own GGUF or `.strata` file: `--model-path` (with `--custom-label` to name it). It joins the list as
its own build and gets a run config of its own; the family rules follow the file's architecture.

## `strata launch`: the flags every model takes

Defined in `launch/cmd.py:74-176`; the accepted values in `launch/settings.py:24-39`. Defaults there
when not stated. Unknown flags and misspelled families get a plain message with the closest match.

### What to run

| Flag | Values | Meaning |
|---|---|---|
| `--preset NAME` | a saved preset name | start it; other flags change it for this start only |
| `--model NAME` | a size, any case (`q2_0`, `IQ3_S`, `ud-q4_k_xl`) | the model size |
| `--family NAME` | a family from the table above | needed when several families offer the size |
| `--model-path PATH` | a folder of shards, one `.gguf` or one `.strata` | run files you already have |
| `--custom-label NAME` | | the name your own build is listed under (with `--model-path`) |
| `--data-dir DIR` | | where downloaded model files are stored |
| `--move-data` | | move the data folder when asked during setup |
| `--context SIZE` | `32k`, `64k`, `128k`, `256k`, `200k`, `512k` or a token count (at least 8k; k = 1024) | default: the catalog maximum that fits; the list is `CONTEXTS` in `setup.py` |
| `--kv FORMAT` | `int8` (default), `q4_0`, `k8v4`, `fp16`, `fp8`, `k8v8` - what each family accepts is below | conversation memory format |
| `--vision MODE` | `off`, `on`, `gpu`, `cpu` | pictures; `on` picks the GPU reader from 24 GB of VRAM, the CPU reader below |
| `--parallel N` | 1 to 64 | requests answered at once; the caps per family are below; default fits the card (12 GB: 1, 20: 2, 24: 3, 32 and up: 4) |
| `--mtp on\|off` | `on` (default) | the draft layer |
| `--drafting MODE` | `auto`, `mtp`, `dflash2`, `dfly`, `off` | the drafter; `auto` uses the MTP when several requests run at once. `dfly` is hy4-flash only (see below) |
| `--draft-vocab SUBSET` | `cjk` (default), `en`, `cyrillic`, `fr`, `latin`, `arabic` | which languages the drafter guesses |
| `--split-engine auto\|on\|off` | `auto` (default) | run prefill and decode on separate cards (multi-card NVIDIA/AMD; [SPLIT_ENGINE.md](SPLIT_ENGINE.md)) |
| `--gpu LIST` | e.g. `0` or `0,1` | card numbers to use (default: the engine's choice) |
| `--backend WORD` | `nvidia`, `amd`, `intel`, `auto` | which engine family to fetch |
| `--gpu-roles LIST` | `1=main,0=helper` (cards not named are off) | a role per card; errors with `--gpu` |
| `--tune MODE` | `quick`, `thorough`, `skip` (default) | find the fastest settings first |
| `--tune-allow-small` | | let the tuner also try settings that can change answers very slightly |
| `--set KEY=VALUE` | repeatable | one engine setting (put in the config's `env`; a key starting with `--` goes into `args` instead) |
| `--pool-cores LIST` | `2,4,6,8` or `2-14:2` | per-pool CPU thread counts (goes into `args`, like `--set` with a `--` key) |

Hidden and kept only so old scripts get a plain answer, not a traceback: `--dsv41-package`, `--speed`,
`--full-quality`, `--dspark` - the retired DeepSeek runs (`launch/cmd.py:86,124-125,135`).

### Who can use it

| Flag | Values | Meaning |
|---|---|---|
| `--access KIND` | `local` (default), `lan`, `address`, `cloudflare`, `tailscale` | who can reach the server |
| `--listen ADDRESS` | | a specific address (forces `--access address`) |
| `--port N` | 1..65535, default 8080 | |
| `--api-key KEY` | | the key clients must send |
| `--api-key-env NAME` | | read the key from this environment variable |
| `--new-key` | | make a new API key |
| `--no-api-key` | | share beyond this computer without a key (a warning, never a refusal) |

### Running, and managing

| Flag | Meaning |
|---|---|
| `--save-preset NAME` | save these choices |
| `--retune` | tune again on the next start |
| `--restart` | restart the running launch after setup |
| `--no-tui` | no screens: serve, print the address, return |
| `--open` | open the web page when it is serving |
| `--yes` | answer the questions with their defaults |
| `--plan` | show what would happen and exit; nothing changes |
| `--feed URL\|DIR` | where the signed update feed is (default `$STRATA_UPDATE_FEED`) |
| `--output human\|json` | machine-readable plan and status |
| `--list-presets`, `--delete-preset NAME` | manage saved presets |
| `--status`, `--stop`, `--show-key` | inspect what this command is serving |

## `strata launch`: the flags only some families accept

`launch/cmd.py` rejects these for the wrong family rather than ignoring them
(`apply_defaults`, `launch/cmd.py:438-441`).

| Flag | Family | Meaning |
|---|---|---|
| `--engine-path FILE` | hy4-flash only | a locally built Strata engine (default `build-local-h20/strata` or `build/strata`) |
| `--pack-path DIR` | hy4-flash only | a prepared pack (default: beside the GGUF) |
| `--expert-vram GiB` | hy4-flash only | the resident GPU expert budget |
| `--resident-experts` / `--no-resident-experts` | hy4-flash only | pin the RAM expert tier (default: yes) |
| `--dfly-model GGUF` | hy4-flash only | external Q8_0 draft GGUF; selects Dfly |
| `--draft-tokens N` | hy4-flash only | guesses per verify window: MTP 1..7, Dfly 1..5 |
| `--drafting dfly` | hy4-flash only, with `--dfly-model` | the external drafter |
| `--draft on\|off` | inkling-2-mini only | its built-in drafter (written as `--draft off` in `args`, or `--set draft=on`) |
| `--turbo`, `--turbo-max` | inkling-2-mini only | skip the long tail; sets `STRATA_INK_TAIL_SKIP=turbo\|turbo-max` |
| `--fast-kernels` | inkling-2-mini only (R9700 today) | sets `STRATA_INK_FAST_KERNELS=1` |
| `--deterministic` | the Qwen/Flash-Next models | identical answers for identical input; sets `STRATA_DETERMINISTIC=1` ([DETERMINISTIC.md](DETERMINISTIC.md)) |

The same flag, different doors per family:

| | `qwen4exp` families | `qwen36` / `ornith` | `hy4-flash` | `inkling-2-mini` |
|---|---|---|---|---|
| `--kv` | `int8` (default), `q4_0`; `fp16` is the engine's default and is written only when asked or under 8192 tokens (`setup.py:222-226`) | `fp32` is the engine's default and is left unwritten; `fp16`; `fp8`/`int8`; `fp4`/`q4_0` (rotated) (`setup.py:10181`, `10266`) | `fp16` default (written only when asked); `int8` goes in as `q8`, the 8-bit MLA cache; there is no 4-bit cache for it (`setup.py:10182`, `11244`) | `fp16`, `fp8`; CUDA also `k8v8`, `k8v4`; the Qwen words map over (`int8`=`k8v8`, `q4_0`=`k8v4`); on HIP/Metal/SYCL those clamp to `fp8` (`setup.py:12025-12030`, `settings.py:40-73`) |
| `--parallel` | 16 on NVIDIA/AMD, 8 elsewhere (the engine keeps that many); 1 with the DFlash2 drafter | fit to the card | exactly 1 | 1 to 64 (its default) |
| `--drafting` | `auto`, `mtp`, `dflash2`, `off` | the file's own MTP block (`--mtp 2`) | `dfly2` default; `off`; `dfly` with `--dfly-model` | DFlash 2 only, `dflash2`/`off` (`strata_control/inkling_family.py:41`) |
| `--context` | up to 512k; rope scaling starts past the trained 262144 | per the file | per build (`hy4_fit.py`) | up to 1,048,576 |

## The run config: `strata-<model>.json`

Setup writes it (`write_config`, `setup.py:7687`), the Terminal updates it, the server reads it at every
start (`serve/server.py`). The web page's Settings tab and `strata profile set` edit a checked subset
(`serve/runconfig.py:12-42`). Setup run again for the same model keeps every key it did not write itself
(`SETUP_KEYS`, `SETUP_ENV`, `SETUP_VISION`, `carry_over`, `setup.py:7704-7713`).

### Keys setup and the Terminal own

| Key | Type | Meaning |
|---|---|---|
| `exe` | path or `component:strata-engine` / `-hy4` / `-inkling` | the engine program to start |
| `args` | list of strings | the engine options - the model-specific part, section by section below |
| `args_written` | list | setup's own copy of `args`; where `args` differs, that is your hand edit and it wins |
| `cwd` | path | working folder |
| `tokenizer` | path | tokenizer folder |
| `model_name` | string | the name the server reports |
| `arch` | `qwen4exp`, `qwen35moe`, `hy4flash`, `inkling2_loop` | the engine path and family rules |
| `log` | path | the engine's log file |
| `lib_dirs` | list of paths | extra dynamic-library folders (the ROCm libraries) |
| `port`, `host` | int / string | where the server listens (the Terminal's `--access` sets both) |
| `api_key` | string, or `"none"` | the key; `"none"` means deliberately open (one warning) |
| `backend` | `cuda`, `hip`, `sycl`, `metal` | which GPU backend |
| `gpu` | int or list | the card(s); a list means the layer split |
| `gpus_asked`, `gpus_by`, `gpu_order`, `gpu_roles`, `gpu_none`, `gpu_cards` | bookkeeping | records that you chose cards, so re-setup keeps them (`strata_control/gpu_roles.py:203`) |
| `layer_split` | `"auto"`, `"18"`, `"16,32"` | the multi-card split (`serve/split.py`) |
| `draft_vocab` | `cjk`, `en`, `cyrillic`, `fr`, `latin`, `arabic` | the drafter's language subset |
| `drafting` | `auto`, `mtp`, `dflash2`, `dfly2`, `off` (older files may say `dspark`) | which drafter (family defaults: `dfly2` hy4, `dflash2` inkling) |
| `parallel` | int | simultaneous request slots |
| `vision` | object or absent | the picture reader (see the block below) |
| `env` | object | engine settings as environment variables (last section here) |
| `cuda` | `12` | the machine has only the CUDA 12 runtime (the server adds the 12 kernels and hides the 13 ones) |
| `shape_title`, `ui_budget_work_gib`, `ui_budget_*` | string / numbers | shape-engine and app budget extras |

### Keys you can add or edit (the server reads them; setup keeps them)

The web Settings tab and `strata profile set NAME key=value` cover the checked subset in
`serve/runconfig.py` (`EDITABLE`): `sampling.temperature/top_p/top_k/min_p`, `reasoning_budget_tokens`,
`fit_max_tokens`, `anthropic_thinking`, `effort_position`, `aliases`, `idle_unload_s`, `mtp`,
`lazy_load`, `engine_silence_s`, `api_monitor`, `open_browser`, and the engine argument
`--vram-reserve-mib` (kept in `args`). The rest you edit in the file itself. A change takes effect from
the next start of the model.

| Key | Type / range | Meaning (default) |
|---|---|---|
| `sampling.temperature` | number ≥ 0 (0 = greedy) | for requests that send none (the model card's: 1.0 thinking, 0.7 not) |
| `sampling.top_p` | 0 < x ≤ 1 | |
| `sampling.top_k` | integer 1..64 | |
| `sampling.min_p` | 0 ≤ x ≤ 1 | |
| `sampling.presence_penalty`, `sampling.frequency_penalty` | ≥ 0 | |
| `sampling.repetition_penalty` (alias `repeat_penalty`) | > 0 (1 = off) | |
| `sampling.penalty_last_n` (alias `repeat_last_n`) | integer ≥ 0 | |
| `sampling.seed` | positive integer | |
| `sampling.strata_tune` | object: `pcie_frac`, `spec_min_p`, `aux_cpus` | a saved tuning's per-request settings; do not edit by hand |
| `sampling.experimental_speed_projection` | true / false | the engine's speed projection where it has the vector |
| `reasoning_budget_tokens` | integer ≥ 0 (0/empty: no cap) | cap the thinking of every request |
| `reasoning_effort` | `low`, `medium`, `high` | the server's default thinking level; none of these is passed to the engine |
| `fit_max_tokens` | true / false (**true**) | shorten a `max_tokens` that does not fit the context, or answer 400 like llama.cpp |
| `answer_room` | true / false (true) | leave room for the answer when the thinking budget fills the context |
| `anthropic_thinking` | `model` / `on_request` | Anthropic requests that do not ask for thinking |
| `effort_position` | `start` (default) / `end` | where a non-default effort goes; `end` keeps the cache when it changes |
| `aliases` | list of names | other model names the server lists and answers to |
| `idle_unload_s` | number ≥ 0 (0/empty: never) | unload the model after this idle |
| `mtp` | false | start without the draft layer (~1 GB less graphics memory, slower); absent/true: as installed |
| `lazy_load` | true | start without loading; the first request loads it (refused when `vision` is set) |
| `engine_silence_s` | number ≥ 0 (default 300; 0 = wait) | end a request when the engine says nothing this long |
| `api_monitor` | true | keep the last 100 requests for `/api-monitor` |
| `open_browser` | true / false | open the chat page when the model is ready |
| `strict_model` | true | reject unknown `model` names in requests (also `$STRATA_STRICT_MODEL=1`) |
| `min_free_vram_mib` | number | answer 503 unless that much VRAM is free before the load |
| `before_load` | command or list of commands | run before the model is (re)loaded (conflicts with `--offline`) |
| `slot_save_path` | directory | enables llama-server-style `/slots` save and restore |
| `replicas` | integer, or `[{"gpus": [0,1]}, …]` | data-parallel engine replicas |
| `split_serve` | `{"prefill_gpu": 0, "decode_gpu": 1}` | prefill and decode on separate cards ([SPLIT_SERVE.md](SPLIT_SERVE.md)) |
| `allowed_hosts`, `cors_origins`, `trusted_origins` | lists | web security |
| `mcp_servers` | object, Claude Desktop's `{"mcpServers": …}` form | chat tools from MCP servers ([MCP_SERVER.md](MCP_SERVER.md)) |
| `vram_elastic` | false | opt out of the vision reserve default ([VRAM_ELASTIC.md](VRAM_ELASTIC.md)) |
| `expert_profile_save`, `expert_profile_save_every` | path / seconds | keep a learned expert heat map |
| `hip_ordinal` | integer | the recorded `strata-device --list-devices` ordinal |
| `user_args` | list of engine options | your hand-chosen engine options, merged over `args` at every start (`strata_control/user_args.py`) |

`--reasoning-effort high` typed into `args` is not an engine option: the server takes it out of them and
reads it as `reasoning_effort` (`serve/server_parts/http_api.py:479`).

### The `vision` block

| Sub-key | Meaning |
|---|---|
| `exe` | the picture reader program (`strata-vision`) |
| `cpu_exe` | the CPU reader behind a GPU/accelerated one (the chain, [IMAGES.md](IMAGES.md)) |
| `mmproj` | the projector file |
| `model` | the text model, opened for its vocabulary only |
| `gpu` | true: read pictures on the graphics card; false: on the CPU |
| `max_tokens` | picture tokens (default 1024) |
| `threads` | CPU-reader threads |

Sub-keys outside this list are yours and survive a re-run (`SETUP_VISION`, `setup.py:7711`), including
an `mmproj` of your own that still exists.

### The `images` block (image generation, opt-in)

Written by `strata setup --image-gen`; the rules are in `serve/images.py:21` and
[IMAGES.md](IMAGES.md): `exe`, `backend` (`vulkan` / `cuda` / `hip`), `diffusion_model`, `vae` (or
`vae_decoder`), `quant`, `args`, `lib_dirs`, `gpu`, `env`, `noise`.

## The engine options in `args`, family by family

`args` is a list of flags and values for the engine program. Setup writes the set below for each family;
you may add or change options there (or in `user_args`) and they win. Every engine flag listed is a flag
that engine's own sources parse - a flag for one engine program is refused by another
([HOW_IT_WORKS.md](HOW_IT_WORKS.md)). The measured meaning of the important ones is in
[DETAILS.md](DETAILS.md); a tuning screen for all of them lives in the Terminal.

### Qwen3.8-Flash-Next: `qwen`, `swift`, `coder`, `unsloth`, `gyro`, `nvfp4`

The base every install gets (`strata_control/setup_config.py:218-221`):

| Option | Meaning |
|---|---|
| `--pack DIR` | the pack (tokenizer; and the expert file `experts.bin` where one was prepared) |
| `--native GGUF…` | the model file (shard 1; repeat for shards, plus `--native-dense-gguf` when the dense side is a file of its own) |
| `--ple-gguf FILE` | the shard holding the PLE (per-layer token embedding) table |
| `--embd-gguf FILE` | the BF16 token-embedding file (the ready-made pack mode) |
| `--expert-profile FILE` | the expert heat profile (`data/expert-profile.bin`; the Coder its `expert-profile-coder.bin`) |
| `--expert-cache auto\|N` | the GPU expert cache; N slots on a unified-memory GPU |
| `--prefill auto\|auto:32768\|N` | the prompt chunk |
| `--spec 4`, `--spec-min-p 0.5` | speculative decode depth and its acceptance floor |
| `--mtp DIR` | the runtime draft layer folder (`mtp/rt`), or `--mtp 0` when off |
| `--max-context N` | the context |

Written only when the situation asks (`setup_config.py:222-431`):

| Option | When |
|---|---|
| `--kv int8\|q4_0` | context over 8192, or a format you asked for |
| `--rope-scaling yarn\|longrope\|llama3 --rope-scale F` | a context past the trained 262144 |
| `--ssd-experts` | GPU+SSD streaming when host RAM is too small for a RAM budget |
| `--resident-budget-gib N` | the low-RAM mode: this many GiB of the most-used experts pinned in RAM |
| `--resident-experts` / `--mmap-experts` | experts copied into RAM / read from the file in place |
| `--ple-io ram` | keep the PLE table in RAM instead of streaming it |
| `--kv-resident 32768` | stream KV past this mark instead of re-prefilling (the drafter path) |
| `--vram-reserve-mib N` | VRAM left free for other programs (engine default 700); the web Settings tab edits it in place |
| `--vision` | pictures are on (the reader itself is the `vision` block) |
| `--pool-workers N` | the CPU expert threads for this card and model |
| `--peer-device 1`, `--peer-reserve-mib N` | the second card's expert tier ([SECOND_GPU.md](SECOND_GPU.md)) |
| `--prefill auto:32768 --mtp-q4 all --mtp-hnorm stream` | a DGX Spark (GB10), measured faster ([DGX_SPARK_LINUX.md](DGX_SPARK_LINUX.md)) |
| `--draft dflash2 --draft-model PACK --draft-fallback none --mtp-draft-vocab BIN --spec 6 --draft-conf 0.8` | the DFlash2 drafter instead of the MTP layer (`--drafting dflash2`; the pack is fetched by `strata drafting fetch`) |
| `--control-vector-scaled E:1.0 --control-vector-layer-range 4 44 --cvec-mode per-token --cvec-dir DIR` | Expert Predictive Caching, only when asked ([EXPERTDEC.md](EXPERTDEC.md) / [KV_PREFETCH.md](KV_PREFETCH.md)) |
| `--batch-mtp`, `--batch-groups` | batched MTP decode and pipeline groups with several slots ([BATCHING.md](BATCHING.md)) |

`qwen36` / `ornith` (`install_own_path`, `setup.py:10118`): `--native FILE --max-context N
--expert-cache auto --kv int8 --prefill auto --mtp 2` (the file's own MTP block: `--mtp N` counts the
guesses; `--mtp 0` when `--mtp off`), plus a second card's `--peer-device 1 --peer-reserve-mib N`,
`--expert-vram N` when keeping VRAM free, `--pool-workers N` and `--vision`. There is no `--pack`,
`--native` shard split, `--expert-profile`, `--ple-gguf`, `--spec` or `--draft` path here. The same
`strata` binary answers on its `q36` path (`engine/src/qwen35/q36_engine.cu:5359-5443`), and there
`--kv` means `fp32` (its default) / `fp16` / `fp8` (`int8`, `q8`) / `q4` - setup asks for `int8`. Intel
Arc (SYCL) refuses these two families.

### Hy4-Flash

The engine is `strata-hy4`; files: one `.strata` build (`SQ-128`, `SQ-96`, `SQ-64`, best quality first;
`SQ-32` exists but is never offered) plus the shared Engram shard (Q8_0, read from the SSD) and an
optional Vision shard (`strata_control/hy4_family.py`, `hy4_fit.py:76`).

| Option | Meaning |
|---|---|
| `--native FILE` | the build (`Hy4-Flash-SQ-128/96/64.strata`) |
| `--engram FILE` | the Engram shard (every build shares one) |
| `--max-context N` | the context, per build and RAM (`hy4_fit.py`) |
| `--session-reuse 1` | reuse a conversation's longest common prefix |
| `--vision FILE` | the Vision shard |
| `--layer-split auto` | written beside the config's `layer_split: auto` on two cards |
| `--vram-experts-gb G --ram-experts-gb G` | the expert placement plan (the rank-cut rule; `setup.py:10734`); `--ram-experts-gb 0` means GPU+SSD only |

Its drafting is the built-in DFly2 (`drafting: dfly2` in the config, `off` to stop); the GGUF-only Dfly
is `--dfly-model GGUF` on the command line. `strata-hy4`'s own parse list also has `--parallel`,
`--draft`, `--draft-tokens`, `--draft-model`, `--dfly-steps`, `--draft-kv-safety`, `--mtp`,
`--max-tokens`, `--chat-template`; the KV format comes from the `STRATA_HY4_FLASH_KV` env entry, not
from `--kv`. Pictures: the server's `serve/hy4_flash_pictures.py` path, `--pictures off` to disable.

### Inkling-2-Mini

The engine is `strata-inkling`; native `.strata` v1.1 builds (SQ-20 / SQ-15 / SQ-10 + Vision), or the
GSQ-RCO GGUF / Unsloth GGUFs / official safetensors (`INKLING_COMMUNITY_SOURCES`, `setup.py:874+`).

| Option | Meaning |
|---|---|
| `--native FILE` | the model file |
| `--max-context N` | the context (up to 1,048,576; the placement is planned per context, `inkling_fit.py`) |
| `--kv fp16\|fp8\|k8v8\|k8v4` | fp16/fp8 everywhere; k8v8/k8v4 on CUDA only (`inkling_kind.py:34`) |
| `--draft off` | the drafter off (written only when off; the config's `drafting` is the record) |
| `--vision FILE` | the Vision shard (with `--vision-reader cpu\|gpu\|hybrid`) |
| `--vram-experts-gb G --ram-experts-gb G` | the placement plan; absent: the engine default |
| `--ssd-experts` | the SSD expert tier when the plan has one |

Its drafter is DFlash 2 only (`drafting: dflash2`, `off`); `auto` starts it only when the measured probe
shows at least a 1.10x gain (`inkling_family.py:50`), and `dspark` in an older config reads as DFlash 2
(`inkling_family.py:41`). The engine's own parse list also has `--parallel`, `--mamba-slots`,
`--mamba-resident`, `--draft` (`on`, `off`, `auto`; with `--draft-beam 1..8` and `--draft-adapt`),
`--max-tokens`, `--control-vector*`. Drafting is forced off when layers split across CUDA cards
(`serve/inkling_kind.py:181`). `--vision gpu` on Apple
silicon is refused (the server keeps it on the CPU path); vision on HIP needs 12 GiB free VRAM.

## Engine settings as environment variables

The `env` object in the run config holds engine settings as `STRATA_*` variables; the engine reads every
variable that starts with `STRATA_`. `strata launch --set NAME=value` adds one; the web Advanced screen
edits them with the engine's own list as the check. The full catalog, with what each is for:
[SETTINGS.md](SETTINGS.md), generated from `terminal/data/settings-register.json`. The measured detail
is in [DETAILS.md](DETAILS.md). Do not set one by guessing: the Terminal's screens and `strata tune auto`
choose most of them for your card.

What setup itself writes (`SETUP_ENV`, `setup.py:7706` - a re-run refreshes only these):
`STRATA_HIPBLASLT_TUNING`, `STRATA_ROCBLAS_TUNING`, `STRATA_RESIDENT_PIN` (setup writes only `0`; a `1`
is yours), `STRATA_NO_ARENA_THP`, `STRATA_MMQ_KQ`, `STRATA_HC_Q8`, `STRATA_ROUTE_TAIL_SKIP`, and for
gfx1103/gfx1150 cards the 17 measured switches (`STRATA_GDN_HEAD=1`, `STRATA_GDN_PP=2`,
`STRATA_GDN_CONVL2=1`, `STRATA_GDN_NOY=1`, `STRATA_CVEC_FUSE=1`, `STRATA_PF_PAD=1`, `STRATA_Q8_PACKED`,
`STRATA_Q6_PACKED`, `STRATA_MMVF_ROWS`, `STRATA_ATTN_LANECELL`, `STRATA_EXPERT_V2`, `STRATA_TSUM`,
`STRATA_LFUSE`, `STRATA_GDN_SPLIT`, `STRATA_QFUSE`, `STRATA_PLE_BATCH`, `STRATA_SH_STREAM` -
`setup.py:4567-4603`).

The ones a Terminal flag writes for you: `STRATA_INK_TAIL_SKIP=turbo|turbo-max` (`--turbo`,
`--turbo-max`), `STRATA_INK_FAST_KERNELS=1` (`--fast-kernels`), `STRATA_DETERMINISTIC=1`
(`--deterministic`), `STRATA_HY4_FLASH_KV=fp8` (`--kv fp8` on hy4), `STRATA_METAL_STREAM=1` (an adopted
Metal build). The server-side family variables are few and named in the code:
`STRATA_INKLING_EFFORT`, `STRATA_INKLING_IMAGE_MAX_MP`, `STRATA_INKLING_KEEP_CHATS`,
`STRATA_INKLING_KEEP_IDLE_S` (`serve/inkling_dialect.py`, `serve/inkling_kind.py`), the
`STRATA_HY4_FLASH_*` runtime switches (`strata_cli/launch/cmd.py:1025`; an old `STRATA_HY4_*` name is
migrated). The server's own variables (`STRATA_API_KEY`, `STRATA_URL`, `STRATA_ALLOWED_HOSTS`,
`STRATA_UPDATE_FEED`, `STRATA_DATA_DIR`, `STRATA_COMPONENTS_DIR`, `STRATA_TUNE_DIR`,
`STRATA_LAUNCH_PRESET_DIR`, `STRATA_CONNECTION_DIR`, `STRATA_INSTALL_DIR`, `STRATA_SYCL_BIN`,
`STRATA_NO_PRESET`, `STRATA_TUNE_GPU_LOCK`, …) are documented where they are read; grep `os.environ` in
`terminal/serve/` and `terminal/strata_cli/`.

## The saved preset (a different JSON)

`strata launch --save-preset NAME` keeps your answers, not the run config
(`launch/store.py`, files in `~/.config/strata/launch-presets/` - `STRATA_LAUNCH_PRESET_DIR` moves it).
The JSON fields mirror the flags: `name`, `family`, `model`, `model_path`, `custom_id`, `custom_label`,
`engine_path`, `pack_path`, `expert_vram`, `resident_experts`, `dfly_model`, `draft_tokens`, `data_dir`,
`gpus`, `gpu_roles`, `context`, `kv`, `vision`, `parallel`, `drafting`, `draft_vocab`, `split_engine`,
`mtp`, `tune`, `tune_allow_small`, `access`, `listen`, `port`, `api_key`, `no_key`, `extra` (the `--set`
values), `tuned_preset`, `tuned_at`, `last_used`, `created` (`launch/settings.py` `SCHEMA
strata.launch/1`).

## Other commands that reach the same options

`strata --help` lists everything; these are the ones that set up, serve or change a model's options.
Every leaf takes `--output human|json` (`--json`, `--quiet` where one-shot).

| Command | What it does with a model's options |
|---|---|
| `strata serve --profile CONFIG.json` | start an existing run config in the foreground; `--host --port --parallel --batch-groups --max-queue --queue-timeout --batch-telemetry --offline --ready-file --shutdown-timeout --plan` (`cli.py:67-88`) |
| `strata profile create/list/show/validate/set/use-config/edit/history/rollback` | typed serving overrides over a run config, kept out of setup's file; `set NAME key=value` takes the `EDITABLE` keys above, `show --effective`, `--if-revision`, `--plan` (`cli.py:90-126`) |
| `strata models list/inspect/explain/import/remove/move` | the installed models and their run configs: where files are looked for, what was found, adopt your own files, move the data folder (`cli.py:162-203`) |
| `strata install [--update] …` | run `setup.py` with the classic flags (`--model`, `--family`, `--context`, `--kv`, `--vision`, `--image-gen`, `--parallel`, …; `terminal/setup.py --help`) |
| `strata drafting plan\|fetch` | get the draft layer or DFlash2 drafter for a config: `--data-dir --config --family --model --mode auto\|mtp\|dflash2\|off --no-split --if-needed --throttle` (`drafting_cmd.py`) |
| `strata split-engine apply --config CONFIG.json [--out FILE]` | turn split-engine on or off for one config (`split_cmd.py`) |
| `strata engine calibrate --profile P (--plan\|--measure\|--apply-result\|…)` | measure, review and apply engine tuning (`cli.py:211-223`) |
| `strata tune plan/run/apply/rollback/status/list`, `tune auto TARGET`, `tune report` | bounded configuration search with retained evidence; `presets list/status/show/apply/rename/delete/undo/export/import/effective/off/recheck` manage the saved tunings (`tune_commands.py`) |
| `strata status / monitor / logs / connection / config show` | read what is serving and its settings; `--url --connection --credential-env --timeout` (`monitor_commands.py`) |
| `strata connect [APP] --check\|--write` | wire the coding apps to the running launch (`launch/cmd.py:178-196`, [MCP_SERVER.md](MCP_SERVER.md)) |
| `strata doctor`, `strata components verify/plan/backends/engine`, `strata update` | check and change the engine components a run config names (`cli.py:130-160`, `update_cmd.py`) |
| `strata runtime start/status/verify/stop/restart/cleanup`, `strata ops …` | owned instances of a saved profile, with typed operator recipes (`cli.py:232-324`) |
| `strata bench run --suite … / report / compare` | the standard benchmark and serving suites with JSON evidence (`cli.py:326-381`, [BENCHMARK_PROTOCOL.md](BENCHMARK_PROTOCOL.md)) |

`strata code`, `strata timeskip` and `strata topo` are development tools, not model options.

## Keeping this page true

Every rule above has a source file named beside it. When a flag or key changes, change the file that
defines it and this page together: `launch/cmd.py` and `launch/settings.py` for the CLI, `setup.py` and
`serve/runconfig.py` for the JSON, `MODELS`/`FAMILIES`/`HY4_FAMILIES`/`INKLING_FAMILIES` for the
families. A generated catalog (like [SETTINGS.md](SETTINGS.md) gets from
`tools/settings_register.py`) is a later step; for now this page is kept by hand.
