# Astro 7 Hybrid Rendering × Azure：エンタープライズ向けアーキテクチャ

---

## 0. エグゼクティブサマリー

Astro 7 は従来の SSG フレームワークとは異なり、

- 静的（SSG）
- 動的（SSR）
- キャッシュ付き動的（Route Caching）
- 部分的動的（Server Islands）

を統合した **ハイブリッドレンダリングアーキテクチャ** を提供する。

本レポートでは、この特性を Azure と組み合わせることで、以下を同時に実現する方法を整理する：

- セキュリティ
- スケーラビリティ
- 運用性
- コスト最適化
- AI / Agent 拡張性

---

## 1. Astro 7 の設計思想

### 1.1 基本コンセプト

> 「静的をデフォルトとし、必要な部分だけ動的化する」

重要なのは、Astro 7 の価値を “全部 SSR” でも “全部 SSG” でもない、ルート単位・コンポーネント単位・キャッシュ単位のレンダリング制御として捉えることです。Astro の on-demand rendering は、既定では静的生成しつつ、必要なページや API endpoint だけ prerender = false にしてリクエスト時レンダリングできます。さらに Server Islands は、ページ全体の高速表示を維持しながら、個別の動的・個人化コンポーネントだけを遅延 SSR できます。Route Caching は、on-demand rendered pages / endpoints のレスポンスに対して、max-age、stale-while-revalidate、タグ/パス invalidation、routeRules を使える platform-agnostic API を提供します。

### 1.2 レンダリングモデル

| モデル | 特徴 | ユースケース |
|---|---|---|
| SSG | ビルド時生成 | ドキュメント、LP |
| SSR | リクエスト時生成 | 認証画面 |
| Route Caching | SSR + キャッシュ | 一覧、ランキング |
| Server Islands | 部分SSR | ユーザー情報 |

---

## 2. Azure 上でのアーキテクチャ設計

| Astro 側の機能/設計                   | Azure 上の対応パターン                                              | エンタープライズ上の意味                             |
| ------------------------------- | ----------------------------------------------------------- | ---------------------------------------- |
| SSG / prerendered HTML          | Azure Static Web Apps、Storage static website、Front Door/CDN | 公開コンテンツ、ドキュメント、ヘルプ、ポータルの共通部分を低コスト・高速配信   |
| On-demand rendering / SSR       | App Service、Container Apps、AKS                              | 認証後の画面、権限別表示、業務データ参照、AI 応答生成             |
| Route Caching                   | Astro cache provider + Front Door cache rules               | SSR の都度実行を避け、準リアルタイム更新とコスト削減を両立          |
| Server Islands                  | SSR origin + クライアント fetch                                   | ページ全体は静的、ユーザー情報・通知・権限付き部品だけ動的化           |
| `src/fetch.ts` Advanced Routing | API gateway / middleware / auth guard                       | 認証、監査、API ルーティング、AI endpoint 切替をアプリ入口で統制 |
| JSON logging                    | App Insights / Log Analytics                                | 実行ログを機械可読化し、運用・障害解析・AI 開発ループに接続          |

Astro の on-demand rendering はサーバーアダプターが必要であり、Node.js、Netlify、Vercel、Cloudflare などの公式アダプターが存在します。Azure で Astro SSR を使う場合、@astrojs/node の standalone 出力を App Service / Container Apps / AKS に載せるのが現実的です。一方、Azure Static Web Apps は静的アセットを地理分散ポイントから配信し、API endpoint を serverless architecture でホストすることを主眼にしたサービスです。したがって、Astro の完全な SSR origin として使うより、静的フロント + 別 API/SSR origin 連携として考える方が安全です。

以下の図は、Astro 7 のハイブリッドレンダリングを Azure 上で分離配置する参照モデルです。静的配信、動的 SSR、API/AI、Private Link、CI/CD、監視を分けて考えることで、セキュリティとコストを両立しやすくなります。

![Architecture](../images/astro_azure_hybrid_reference_architecture.png)

Astro 7 の SSG/SSR/Route Caching を Azure 上で分離配置する考え方。静的コンテンツはエッジで配信し、動的・認証・AI/API 処理は App Service / Container Apps / Functions 側で処理し、Private Link と WAF で保護する

### 2.1 レイヤー構成

#### Edge Layer
- Azure Front Door Premium
- CDN / キャッシュ
- WAF

👉 静的配信・高速化・セキュリティ

---

#### App Layer
- App Service
- Container Apps

👉 Astro SSR 実行

---

#### API / AI Layer
- Azure Functions
- Container Apps
- Azure AI Foundry

👉 業務ロジック / AI 処理

---

#### Data Layer
- Azure SQL / Cosmos DB
- Storage / Key Vault

👉 データ管理

---

## 3. Azure サービス選定

### 3.1 Static Web Apps

静的優先・小〜中規模ポータル・API 連携に強い

**特徴**
- 静的配信 + 認証統合
- GitHub Actions 連携

Azure Static Web Apps は、コードリポジトリから Azure へ full stack web apps を自動デプロイし、GitHub / Azure DevOps のブランチ監視により push や PR でビルド・デプロイされます。静的アセットは従来の単一 Web サーバーではなく地理分散されたポイントから配信されるため、エンドユーザーに近い場所から高速に配信されます。また、Static Web Apps は Microsoft Entra ID と GitHub の認証統合、ロール定義、バックエンドルーティング、PR ベースの staging versions も備えます。

ただし、Static Web Apps の強みは “SSR が不要な静的/SPA/静的生成サイト” です。Astro サイトを純 SSG で公開する、または /api は Functions / App Service / Container Apps に逃がす場合はよい選択です。社内ポータルで private endpoint を使うと、Static Web Apps は public internet から到達できなくなり、VNet 内の private endpoint 経由だけでアクセス可能になります。ただし private endpoint 化するとアプリは VNet のリージョン内でのみ利用可能になり、複数 PoP からのグローバル配信ではなくなる点に注意が必要です。


**適用**
- 社内ポータル
- ドキュメントサイト

**向くケース**
- 社内向けナレッジポータル、ドキュメント、ガイド、学習サイト
- 認証付きだが動的処理が軽いポータル
- API は Functions / Container Apps / APIM へ分離できる構成
- PR preview と GitHub Actions/Azure DevOps 連携を重視する場合

**避けるケース**
- Astro SSR / Route Caching をサーバー側で本格運用したい
- 長時間 API、WebSocket、重い AI ストリーミングを同一基盤で処理したい
- private endpoint とグローバル edge 配信を同時に最大化したい

---

### 3.2 App Service

企業 Web アプリの標準 PaaS origin

**特徴**
- フルマネージドPaaS
- SSRに最適

App Service は、Astro SSR origin を Node.js アプリとして動かす場合の第一候補です。Azure Architecture Center の baseline App Service では、Application Gateway + WAF が単一の public entry point となり、Private Link 経由で App Service にルーティングし、App Service は VNet integration と Private Link で Key Vault / SQL Database / Storage などに安全に接続します。この baseline は、secure、zone-redundant、highly available な Web アプリ設計の参照として提示されています。

App Service は automatic scaling も持ち、HTTP traffic に基づくスケールアウト、Always ready、Maximum burst、prewarmed instances によりコールドスタート遅延を抑える設計ができます。また App Service baseline は、health check、deployment slots、Key Vault、Application Insights、Log Analytics、Azure Policy などの day-2 operation パターンが豊富です。


**向くケース**
- 業務 Web アプリ、社内ポータル、認証付き SSR
- SSR origin を安定運用したい
- EasyAuth / Entra ID / deployment slots / Private Link / App Insights を使いたい
- 運用チームが PaaS 標準運用を望む場合

---

### 3.3 Container Apps

コンテナ化 SSR・AI API・マイクロサービスに強い

**特徴**
- コンテナベース
- スケールゼロ可能

Azure Container Apps は、基盤インフラを管理せずにコンテナアプリを実行する serverless platform です。HTTP traffic、event-driven processing、CPU/memory load、KEDA-supported scaler に基づく動的スケールが可能です。API endpoint、background jobs、event-driven processing、microservices の用途が明示されています。また、internal ingress、service discovery、VNet、Log Analytics、Azure Container Registry なども利用できます。

Astro SSR をコンテナ化する、AI orchestrator を同居させる、MCP server や tool API を分離配置する、という場合は Container Apps が相性良いです。Front Door Premium は Container Apps origin に Private Link で直接接続するチュートリアルを提供しており、public internet を通さずに Front Door から Container Apps へ接続できます。

**向くケース**
- Astro SSR origin を Docker 化して持ち運びたい
- AI/Agent API、MCP server、tool 実行 API をマイクロサービス化したい
- scale-to-zero や KEDA ベースのイベント駆動を使いたい
- App Service より runtime 依存やコンテナ自由度を優先したい

---

### 3.4 Front Door Premium + WAF

エッジ制御・キャッシュ・Private Link の中核

**役割**
- エッジキャッシュ
- セキュリティ境界

Azure Front Door は CDN、dynamic site acceleration、load balancing を提供し、route caching を構成すると edge site がキャッシュを確認し、ヒットしなければ origin に転送します。Front Door の caching は latency と origin load を大きく減らせますが、authenticated API endpoints のような動的アセットは個人情報漏えい防止のためキャッシュすべきではなく、静的ルートと動的ルートを分けることが推奨されています。GET だけが cacheable で、他の HTTP methods は常にネットワークへ proxy されます。

Front Door Premium は Private Link で origin に接続でき、origin を public に公開する必要をなくせます。ただし Azure Front Door Private Link は Azure Static Web Apps を direct private endpoint origin としてはサポートしない旨が記載されているため、Static Web Apps と組み合わせる場合は構成上の制約を確認する必要があります。

---

## 4. エンタープライズ要件対応

| 要件                  | Azure capability                                                           | Astro/Azure 実装コメント                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 認証・認可               | Microsoft Entra ID、App Service EasyAuth、Static Web Apps auth               | Static Web Apps は Entra ID/GitHub 認証を簡単に使え、route rule で認可制御可能 [\[learn.microsoft.com\]](https://learn.microsoft.com/en-us/azure/frontdoor/front-door-caching)。App Service は EasyAuth を使うとアプリ外で認証処理できる [\[learn.microsoft.com\]](https://learn.microsoft.com/en-us/azure/architecture/web-apps/app-service/architectures/baseline-zone-redundant)。                                                                                         |
| ネットワーク分離            | VNet、Private Link、Private DNS、Application Gateway / Front Door Premium     | App Service baseline は WAF → Private Link → App Service → Private endpoints の構成を推奨 [\[learn.microsoft.com\]](https://learn.microsoft.com/en-us/azure/architecture/web-apps/app-service/architectures/baseline-zone-redundant)。Front Door Premium も origin への Private Link 接続が可能 [\[learn.microsoft.com\]](https://learn.microsoft.com/en-us/azure/frontdoor/private-link)。                                                                                 |
| WAF / perimeter     | Azure WAF on Front Door / Application Gateway                              | App Service baseline では Application Gateway + WAF が単一 public entry point となり、悪意ある要求を App Service 到達前にブロックする [\[learn.microsoft.com\]](https://learn.microsoft.com/en-us/azure/architecture/web-apps/app-service/architectures/baseline-zone-redundant)。                                                                                                                                                                                                                         |
| シークレット管理            | Key Vault、Managed Identity                                                 | baseline は TLS 証明書やアプリ secrets を Key Vault に置き、Managed Identity/RBAC でアクセスする設計を示す [\[learn.microsoft.com\]](https://learn.microsoft.com/en-us/azure/architecture/web-apps/app-service/architectures/baseline-zone-redundant)。                                                                                                                                                                                                                                                   |
| 監視・ログ               | Azure Monitor、Application Insights、Log Analytics                           | baseline はアプリコード、runtime、Azure resources の 3 レイヤーで監視する考え方を示す [\[learn.microsoft.com\]](https://learn.microsoft.com/en-us/azure/architecture/web-apps/app-service/architectures/baseline-zone-redundant)。Astro 7 の JSON logging は機械可読ログとして連携しやすい [\[astro.build\]](https://astro.build/blog/astro-7/)。                                                                                                                                              |
| CI/CD               | GitHub Actions、Azure DevOps、deployment slots、自ホスト agent                    | Static Web Apps は GitHub/Azure DevOps と統合し push/PR で build/deploy する [\[learn.microsoft.com\]](https://learn.microsoft.com/en-us/azure/static-web-apps/overview)。App Service baseline は private network 内 self-hosted deployment agents を使う構成を示す [\[learn.microsoft.com\]](https://learn.microsoft.com/en-us/azure/architecture/web-apps/app-service/architectures/baseline-zone-redundant)。                                                               |
| コスト最適化              | Front Door cache、Route Caching、scale-to-zero、App Service autoscale         | Front Door cache は origin load を減らす [\[Access an...soft Learn \| Learn.Microsoft.com\]](https://learn.microsoft.com/en-us/azure/container-apps/how-to-integrate-with-azure-front-door)。Container Apps は多くのアプリで scale-to-zero 可能 [\[learn.microsoft.com\]](https://learn.microsoft.com/en-us/azure/app-service/manage-automatic-scaling)。App Service は prewarmed/always-ready で性能とコストを調整する [\[Configure...soft Learn \| Learn.Microsoft.com\]](https://learn.microsoft.com/en-us/azure/static-web-apps/private-endpoint)。 |
| ガバナンス               | Azure Policy、Defender、Purview、RBAC、IaC                                     | App Service baseline は public network access disable、VNet integration、Private Link、WAF、TLS などを Azure Policy で統制することを推奨 [\[learn.microsoft.com\]](https://learn.microsoft.com/en-us/azure/architecture/web-apps/app-service/architectures/baseline-zone-redundant)。                                                                                                                                                                                                              |
| AI/Agent governance | Azure AI Foundry、Agent Service standard setup、Observability、Content Safety | Foundry baseline は private endpoints、BYO VNet、BYO state stores、Azure Firewall egress control を用いる enterprise chat architecture を示す [\[Authentica...soft Learn \| Learn.Microsoft.com\]](https://learn.microsoft.com/en-us/azure/static-web-apps/authentication-authorization)。                                                                                                                                                                                                         |


---

## 5. 参照アーキテクチャ

### 5.1 社内ポータル：認証付き・社内限定・セキュア

**推奨構成**
- Frontend：Astro SSG + Server Islands
- Hosting：Static Web Apps Standard + Private Endpoint、または App Service internal/private pattern
- Auth：Microsoft Entra ID
- Edge/Ingress：Application Gateway + WAF、または社内ネットワークから private endpoint
- Data/API：App Service / Functions / Container Apps + Private Link
- Secrets：Key Vault
- Monitoring：Application Insights + Log Analytics
- CI/CD：GitHub Actions / Azure DevOps + branch preview

**特徴**
- 高速
- セキュア
- 低コスト

**設計意図**
社内ポータルは、共通ナビゲーション、文書、FAQ、ダッシュボード外枠を SSG 化し、ユーザー固有情報、承認待ち、通知、権限付き業務データだけを Server Islands / API で取得するのがよいです。Static Web Apps の private endpoint は public internet からのアクセスを 403 にし、VNet 内からのみ到達させられます。一方で、private endpoint 化によりグローバル PoP 配信メリットが制限されるため、社内ポータルでは「高速グローバル配信」より「ネットワーク閉域」を優先する判断になります

---

### 5.2 業務Webアプリ：静的 + 動的を混在する業務アプリ

**推奨構成**
- Front Door Premium + WAF
- App Service Premium v3/v4 or Container Apps as Astro SSR origin
- Static assets / prerendered pages は Front Door cache
- /dashboard, /account, /admin, /api/* は SSR/API origin
- Azure SQL / Cosmos DB / Storage / Key Vault は Private Link
- Managed Identity による workload identity
- App Insights + OpenTelemetry + structured logs

**特徴**
- 柔軟性
- スケーラブル

**設計意図**

業務アプリでは、ログイン前のページ、ヘルプ、製品説明、規約、公開ドキュメントは SSG + CDN cache に寄せ、ログイン後の personalized route は SSR にします。Astro の routeRules と Astro.cache.set() は、準リアルタイムでよい一覧・ランキング・マスタ参照に使い、個人情報や権限別 API は明示的に cache off にします。Front Door も authenticated API endpoints はキャッシュすべきでなく、静的ルートと動的ルートを分けることが推奨されています。

---

### 5.3 エッジ最適化構成：エッジ配信 + dynamic fallback

**推奨構成**

- Azure Front Door Premium
- Static origin：Storage static website / Static Web Apps / App Service static assets
- Dynamic origin：Container Apps / App Service
- Cache key：query string behavior を制御
- Cache purge：CMS webhook → Astro cache.invalidate() + Front Door purge
- Fallback：origin down 時は stale response / static fallback page

**特徴**
- 高速配信
- origin負荷削減

**設計意図**
コンテンツ配信中心のサイトは、Front Door のキャッシュで origin load と latency を下げます。Astro Route Caching は、on-demand rendered responses を max-age、swr、tag/path invalidation で制御できます。CMS 更新時は webhook で Astro の invalidation endpoint を呼び、必要に応じて Front Door purge も併用します。個人化ページや Cookie 依存レスポンスは edge cache しないことが重要です。

---

## 6. パフォーマンスとコスト

| モデル | 性能 | コスト | 特徴 |
|---|---|---|---|
| SSG | ◎ | ◎ | 最速・最安 |
| SSR | △ | △ | 柔軟 |
| Hybrid | ◎ | ○ | 最適 |

| 方式             |                                  性能 |                     コスト | 運用                                | 向く用途                    | 注意点                        |
| -------------- | ----------------------------------: | ----------------------: | --------------------------------- | ----------------------- | -------------------------- |
| SSG            | 最速。Front Door / SWA の edge 配信と相性がよい |      origin compute が最小 | ビルド・再生成管理が中心                      | docs、学習サイト、社内ナレッジ、公開ページ | 更新頻度が高い/個人化が多いとビルド設計が重くなる  |
| SSR            |                        常に最新・個人化しやすい | request ごとに compute が発生 | scaling、cold start、DB/API 負荷管理が必要 | dashboard、認証画面、業務処理     | キャッシュなし SSR は高負荷・高コスト化しやすい |
| Hybrid         |                      速度・鮮度・個人化のバランス |     cache hit 率次第で最適化可能 | キャッシュ境界の設計が重要                     | 業務アプリ、社内ポータル、AI UX      | 誤キャッシュは重大事故につながる           |
| Server Islands |                   初期表示を速くしつつ部品だけ動的化 |         動的部品単位で compute | UX と API 設計が必要                    | ユーザー情報、通知、AI パネル        | props サイズ、暗号鍵、キャッシュ制御に注意   |


### ポイント

- キャッシュヒット率が重要
- SSRは最小化
- Edge活用が鍵

Astro の Server Islands は、ページ全体を待たせずに placeholder を表示し、動的 island を別 endpoint から取得します。また、Server Islands は GET で取得される場合に Cache-Control によるキャッシュが可能ですが、props が URL 長上限を超えると POST になり、ブラウザキャッシュが効かない点が明示されています。さらに、rolling deployments、multi-region hosting、CDN が古いページを保持する構成では、Astro の server island props 暗号鍵を ASTRO_KEY で固定する必要があります。これは Azure で blue/green、slot swap、multi-region をする際に重要な実装ポイントです。

---

## 7. AI / Agent アーキテクチャ

Astro は AI の “頭脳” ではなく、Agent 体験を安全・高速・説明可能にする frontend shell として価値があります。Azure AI Foundry の資料では、Foundry は models、agents、tools を統合する unified AI platform であり、networking と RBAC を含む secure deployment 基盤を持つと整理されています。Foundry project は models、agents、data files、tools を 1 か所に構成するコンテナとして説明されています。また、Azure AI Agent Service の agent は、Model、Instructions、Tools の 3 要素で構成され、知識取得やアクションを行う intelligent component として説明されています。

以下の図のように、Astro は Copilot 風 UI、チャット履歴、ストリーミング応答、tool invocation 表示、RAG 結果の引用、承認 UI を提供し、背後に Azure AI Foundry Agent Service、Microsoft Agent Framework custom orchestrator、Azure AI Search、Azure OpenAI、Logic Apps / Functions / API Management / MCP servers を接続します。

![AI Architecture](../images/astro_ai_agent_frontend_pattern.png)

Astro は AI/Agent システムの“軽量で高速な体験層”として機能し、チャット UI、ストリーミング応答、ツール呼び出し、RAG 検索、監査ログを Azure AI Foundry / Copilot Studio / API 層に接続できる。

### 7.1 レイヤー構成

| レイヤー | 技術 |
|---|---|
| UI | Astro |
| Agent | Azure AI Foundry |
| モデル | Azure OpenAI |
| RAG | Azure AI Search |
| ツール | Functions / Logic Apps |

---

### 7.2 Astro の役割

Astro は以下を担う：

- チャットUI
- ストリーミング表示
- ツール結果表示
- 管理画面

👉 **AIアプリのUIレイヤー**

---

### 7.3 ユースケース

- Copilot型UI
- 社内RAG検索
- 業務Agent
- 承認フロー

**Astro frontend の AI UX パターン**

| UX パターン                   | Astro での実装                           | Azure 側                                        |
| ------------------------- | ------------------------------------ | ---------------------------------------------- |
| Copilot-like side panel   | 静的 shell + streaming component       | Foundry Agent Service / Azure OpenAI           |
| RAG answer with citations | Markdown/MDX 表示 + citation component | Azure AI Search / Foundry tools                |
| Tool invocation timeline  | Server Island / client component     | Agent run steps / tool logs                    |
| Human approval            | `/approval/*` SSR route              | Logic Apps / Functions / Agent Framework       |
| Admin console             | SSG + SSR protected routes           | Entra ID / RBAC / App Service                  |
| Cost dashboard            | cached API route                     | Cost Management / token metrics / App Insights |

Foundry baseline architecture は、enterprise chat applications を「chat UI」「domain-specific data repositories」「language models」「persistent orchestration definition or long-lived agent」で構成すると説明しています。同 baseline は、App Service hosted chat UI が private endpoint 経由で Foundry Agent Service と通信し、public access to Foundry portal and agents をブロックする設計を示しています。Agent Service standard setup では BYO VNet と BYO Azure resources を使い、chat/agent state を保持し、Azure Firewall で egress を制御します。


---

### 7.4 Microsoft ecosystem での位置づけ

- Copilot Studio：業務ユーザー・ローコード・M365/Teams 配布が中心。Astro は外部/業務アプリ側の custom UX が必要な場合の frontend
- Azure AI Foundry Agent Service：enterprise-grade agent runtime。Astro は chat UI / dashboard / admin console
- Microsoft Agent Framework：コード主導の orchestration、multi-agent、tool integration。Astro は deterministic orchestrator の UX 層
- API Management / AI Gateway：モデル・ツール・API の認証、レート制限、監査、マルチモデル統制の入口
- Entra / Purview / Defender：ID、データ保護、セキュリティ統制。Build 2026 の社内案内でも、Agent 365 が Entra、Defender、Purview を単一 control plane として拡張し、agent observability、access controls、compliance enforcement を扱う方向が示されています

社内の Foundry Agent Service 資料でも、Basic setup は Microsoft-managed resources に agent state を置く簡易構成、Standard setup は Azure AI Search、Storage、Cosmos DB などを BYO して isolation、data residency、private networking、governance alignment を得る構成として整理されています。エンタープライズ用途では、まず Standard setup を前提に検討するのが妥当です。

---

## 8. 設計ベストプラクティス

### ✅ 推奨

- Static First
- キャッシュ設計
- Edge活用
- SSR最小化

---

### ❌ アンチパターン

- すべて SSR にするf
Astro 7 の価値を捨て、常に compute と DB/API を叩く構成になります。Astro docs も、ほとんどのページが on-demand になると確信するまでは static mode から始めることを勧めています。

- 認証済み API を edge cache する
Front Door docs は authenticated API endpoints のような dynamic assets は、個人情報漏えい防止のため cache すべきでないと明記しています。

- Route Caching を “DB キャッシュ” と誤解する
Astro Route Caching は on-demand response caching の API であり、業務整合性、権限、トランザクション境界を置き換えるものではありません。

- AI agent に多すぎる tools を接続する
Foundry baseline は、agent が各 request で関連しない tools まで呼ぶ可能性があり、コストや予測困難性を高めると注意しています。社内 SRE Agent 資料でも、hallucination 対策として large agent を小さな責務の agent に分割し、各 agent の tools を減らす考え方が示されています。

- Foundry portal で本番 agent を手修正する
Foundry baseline は agent definitions、connections、system prompts、parameters を source control に置き、agent as code として CI/CD で管理することを推奨しています。

---

## 9. アーキテクト視点の判断基準

| 判断軸                            | 推奨                                                  |
| ------------------------------ | --------------------------------------------------- |
| ほぼ静的・認証付きドキュメント                | Static Web Apps + Entra ID + route rules            |
| 静的中心だが一部 API                   | Static Web Apps + Functions / APIM / Container Apps |
| 本格 SSR / 認証後 UI                | App Service + Front Door/App Gateway + Private Link |
| コンテナ自由度・AI microservices       | Container Apps + Front Door Premium + Private Link  |
| 大規模 multi-agent / tool runtime | Container Apps / AKS + Foundry + APIM               |
| 厳格な閉域・監査・運用                    | App Service baseline / Foundry baseline を採用         |


---

## 10. 実装ロードマップ

### Phase 1：現在の Astro sample を Azure 静的配信に載せる
- npm run build で SSG 出力を確認
- Static Web Apps に GitHub Actions で deploy
- staticwebapp.config.json で /admin/* の Entra ID 認証/role 制御を追加
- App Insights ではなく、まず Front Door/SWA logs と GitHub Actions logs を確認

### Phase 2：SSR origin を分離する
- @astrojs/node standalone で App Service または Container Apps に deploy
- /dashboard, /admin, /api/* を SSR / API origin に分ける
- routeRules で /blog/*、/docs/*、/api/public/* を cache、/account/*、/api/private/* を no-store にする
- Front Door route を static / dynamic で分離

### Phase 3：エンタープライズ baseline 化
- Front Door Premium または Application Gateway + WAF
- App Service / Container Apps origin の public network access を抑制
- SQL / Cosmos DB / Storage / Key Vault / AI Search は Private Link
- Managed Identity、Key Vault references、Azure Policy、Defender、Monitor を導入
- App Service では automatic scaling / deployment slots / health check を採用

### Phase 4：AI/Agent frontend 化
- Astro に Copilot-like chat panel を追加
- Backend は Foundry Agent Service standard setup、または Container Apps 上の Microsoft Agent Framework orchestrator
- RAG は Azure AI Search、state は Cosmos DB、ファイルは Storage
- Tool actions は Functions / Logic Apps / APIM / MCP servers
- Token usage、tool latency、agent run steps、evaluation metrics を App Insights / Foundry Observability へ送る

---

## 11. 結論

Astro 7 × Azure は：

> 「静的 + 動的 + AI を統合する次世代Web基盤」

エンタープライズ向けには 「静的にできるものは徹底的に静的化し、動的にすべき部分だけ SSR / Server Islands / API / Agent に逃がす」 という設計思想のプロトタイプとして非常に良いです。Azure と組み合わせるなら、第一候補は Front Door Premium + App Service/Container Apps + Private Link + Entra ID + Monitor です。Static Web Apps は、純 SSG や軽量ポータルでは強力ですが、Astro SSR / Route Caching を本格運用する場合は SSR origin を App Service または Container Apps に分離する方が設計しやすいです。

AI/Agent 方向では、Astro は Agent の UI shell として価値があります。Foundry / Copilot Studio / Agent Framework が agent runtime・orchestration・governance を担い、Astro は chat UI、streaming response、tool invocation 可視化、approval UX、RAG citations、admin console を担う役割分担が自然です。これにより、Microsoft の Agent 開発世界観――Foundry、Copilot Studio、Entra、Purview、Defender、Monitor、GitHub/Azure DevOps――の中に、Astro を 軽量で高速な enterprise AI app frontend として位置づけられます。

### 提供価値

- 高速表示
- セキュリティ強化
- コスト最適化
- AI拡張性

---

## 12. 最終提言

- Astro は「UIレイヤー」として活用する
- Azure は「実行基盤」として分離する
- キャッシュ戦略が成功の鍵

👉 **“モダンなエンタープライズWeb + AIプラットフォーム” を実現可能**
