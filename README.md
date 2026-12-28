# 会话互通（Session Hub）

本项目授权 [DSH Plugin](https://dsh-plugin.org/) 收录本仓库，并在该站展示插件信息。

> **官网：https://jiemoai.work/ — 芥末实验室出品**
>
> **GitHub 仓库**：https://github.com/DIY-WASABI-LAB/dsh-session-hub · **Release v0.2.1**：https://github.com/DIY-WASABI-LAB/dsh-session-hub/releases/tag/v0.2.1
>
> 从 GitHub 安装：`dsh plugin --profile <profile> add github:DIY-WASABI-LAB/dsh-session-hub`

English summary: Official site: https://jiemoai.work/ (Jiemo Lab). Session Hub lets sessions message each other inside renameable workspaces. Every DSH workspace contributes one workspace-backed hub workspace, and you can create, rename, and delete custom workspaces. A session can join several workspaces at once; expand a workspace to see its joined members and add sessions from other workspaces. Members receive the `session_hub` tool and a shared coordination prompt. Incoming messages wake the recipient through its normal turn, so they can consume model tokens. Each workspace has a Pause/Resume control. Selected sets, custom workspace names, pause states, and a small message history are stored through DSH's storage domain; disabling the plugin removes its tool, prompt, and UI, while saved records remain on disk. Each receiving session keeps only its newest `peerContextLimit` (default 3) agent-to-agent messages in the model-visible context; older ones are shadowed before the next step without generating a summary, while raw session history remains append-only.

## 功能

- **按工作区分组**：每个 DSH 工作区在面板里对应一个互通工作区；也可以点「新建工作区」创建自定义工作区。
- **交叉加入**：同一个会话可以同时加入多个工作区，不要求属于该工作区原来的 DSH 工作区；也可以随时把成员移出。每个工作区至少有两个会话才会开启互通。
- **展开查看成员**：工作区默认折叠，点击标题展开；展开后能看到“已加入会话”和成员来源工作区，也可以继续添加其他工作区的会话。
- **工作区改名**：
  - DSH 工作区对应的互通工作区改名时，会同时更新 DSH 侧边栏里的真实工作区名称；
  - 自定义工作区可以改名，也可以删除（删除会移除其成员和最近消息记录）；
  - DSH 工作区本身请在 DSH 的侧边栏里管理，插件里不能删除它。
- **会话工具**：已加入会话获得 `session_hub` 工具，可以：
  - `list`：列出自己所在的互通工作区及每个工作区的其他成员；
  - `send`：在指定工作区里给一个会话发消息（用 `room` 指定工作区，用 `to` 指定会话 ID 或精确标题）；
  - `broadcast`：在指定工作区里给其他所有成员发消息。
- **协作提示**：成员会收到一段系统提示，列出它当前加入的工作区和成员数量。加入多个工作区时，工具要求显式传入 `room`，避免把消息发错组。
- **最近消息和群消息**：面板可查看每个工作区的最近消息；开启后可以以用户身份给该工作区所有成员发一条群消息。
- **暂停/启用**：可以单独暂停某个工作区。暂停保留成员，但成员暂时失去该工作区的 `session_hub` 工具、协作提示和消息投递。
- **异步唤醒**：消息以用户角色消息排入接收方的下一轮，并唤醒冷会话；接收方会按正常模型回合处理。

## 从哪里进入

1. 在侧边栏把鼠标悬停在任一非空会话行上，点击最右侧的链环按钮；或者
2. 打开会话行的 `···` 菜单（或右键菜单），选择 **会话互通…**。

打开面板后，展开目标工作区即可查看已加入成员；点「添加会话」会按来源工作区列出所有可添加的会话。从某个会话的入口打开时，该会话已加入的工作区会自动展开，对应成员行会高亮并滚动到可见位置。面板内的「新建工作区」可以创建自定义工作区；展开工作区后可以改名、暂停，DSH 工作区行还带有真实工作区路径。

## 消息怎样进入会话

- 模型发出的会话间消息以用户角色消息写入接收方的会话日志，`source.kind` 为 `session-hub`。消息以 `[Session Hub]` 开头，并标记发送方标题、会话 ID、目标工作区标题和工作区 ID。
- 每个接收会话的模型可见上下文只保留最近 `peerContextLimit` 条由其他会话发来的 `session-hub` 消息。新的模型间消息进入步骤前，更早的这类消息会从模型可见表层移除，不生成摘要；后续的内置 compaction 也不会再看到它们。
- 在面板里发出的群消息同样以用户角色消息写入成员日志，`source.kind` 为 `user`，并带上工作区信息。这类用户群消息不计入上面的 `peerContextLimit`。
- 发送是异步的：工具会先把消息排入接收方的下一轮并唤醒它，然后马上返回，不等待回复。提示词也会告诉模型不要轮询或在发送后空等。
- 这会产生真实的模型调用，可能消耗 Token。每个工作区默认最多 8 个会话；模型发出的消息默认每个工作区每分钟最多 12 次、每个发送会话在每个工作区每分钟最多 6 次。请只在你确实需要会话互相协作时使用。

## 配置

可以在 DSH profile 的 `cordis.patch.yml` 中覆盖 `session-hub` 行的 `config` 字段；默认值也写在插件的 `cordis.patch.yml` 里。

| 字段 | 默认值 | 含义 |
| --- | ---: | --- |
| `maxParticipants` | `8` | 每个互通工作区最多加入的会话数，范围 2–20 |
| `maxMessageChars` | `4000` | 单条互通消息的最大字符数，范围 100–8000 |
| `maxSendsPerMinute` | `12` | 每个工作区每分钟允许的模型发起操作数（一次 `send` 或一次 `broadcast` 各算一次），范围 1–100 |
| `maxSendsPerSessionPerMinute` | `6` | 每个发送会话在每个工作区每分钟允许的模型发起操作数，范围 1–50 |
| `maxHistory` | `40` | 每个工作区保存的最近消息条数，范围 5–200；面板显示最近几条 |
| `peerContextLimit` | `3` | 每个接收会话在模型可见上下文中保留的最近 `session-hub` 互通消息条数，范围 1–50 |

超过限制时，工具会返回明确的错误，而不是静默丢弃消息。

## 数据与停用

- 成员、暂停状态、最近消息、自定义工作区名称和创建时间通过 DSH 的存储服务持久化，域名为 `session_hub`，表名为 `hubs`，每个互通工作区一条记录。DSH 工作区对应的记录使用 DSH 工作区 ID 作为键；旧版按工作区保存的选择会直接成为对应工作区的成员记录。自定义工作区使用插件生成的 `room-…` 键。
- 自定义工作区删除后会连同成员和最近消息记录一起移除；DSH 工作区对应的记录会在 DSH 删除工作区后不再显示，但请按需在 DSH 侧管理。
- 如果当前 profile 打不开存储域，插件仍可工作，但成员、工作区名称等只保存在内存中；面板顶部会显示持久化警告，重启 DSH 后会丢失。
- 停用或卸载插件后，`session_hub` 工具、系统提示、菜单入口和面板都会消失；已保存的成员记录和工作区名称仍留在存储里。重新启用后会恢复。
- 已归档的会话、空白会话和子代理会话不会进入可选列表；已归档的会话即使原本在成员记录中，也会从界面和生效成员里隐藏。

## 限制

- 一个会话可以同时加入多个工作区；但它必须在当前生效的工作区里才能看到对应工具能力。若同时在多个已开启的工作区中，模型发送消息时必须按成员或工具提示指定 `room`。
- `peerContextLimit` 的清理只作用于模型可见上下文与后续 compaction：被移除的互通消息仍按 DSH 的追加式会话日志保留，历史聊天记录不会物理删除；已经生成并存在于会话里的旧摘要也不会被重写，Session Hub 面板里的最近消息记录同样保持原样。用户从面板发出的群消息（`source.kind` 为 `user`）不属于该计数范围。
- 消息只支持文本，不支持图片或文件附件。
- 面板是轮询刷新的（面板打开时约 5 秒一次，后台约 60 秒一次），不是实时推送；浏览器窗口重新获得焦点时会立即刷新。
- 面板里的群消息发送和模型互相发消息都会唤醒对方，请留意 Token 消耗；只想暂时停掉互通时可以先用工作区的「暂停」按钮，已选成员会保留。暂停不会中止已经开始的模型回合；之后开始的投递会被阻止，后续步骤也不再看到工具与提示。
- 面板中的群消息草稿只保存在当前页面内存中，不会写入会话或磁盘；暂停、关闭面板后仍会保留，发送成功后清空，刷新页面、重启 DSH 或卸载插件后会丢失。
- 工作区改名会立即生效：DSH 工作区改名也会更新侧边栏中的真实名称；自定义工作区名称只保存在 Session Hub 内。
- 删除自定义工作区不可撤销；DSH 工作区本身请使用 DSH 的工作区管理界面删除。
- 从会话入口打开面板时，只会自动展开该会话已加入的工作区；其他工作区保持折叠，需要点击展开。
