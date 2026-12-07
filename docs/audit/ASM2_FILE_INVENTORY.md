# Đối chiếu cây Git ASM2

[Mở cây nguồn tại phiên bản đã kiểm tra](https://github.com/vohuunghiaah/brewlite/tree/45a3de46457a6e45b518a5491a07bb289143a1ed)

| Đường dẫn nguồn | Bản tiếp nhận hoặc cách tra cứu |
|---|---|
| `.env.example` | Viết lại cho v01 |
| `.github/ISSUE_TEMPLATE/bug_report.md` | docs/history/asm2/.github/ISSUE_TEMPLATE/bug_report.md |
| `.github/ISSUE_TEMPLATE/task.md` | docs/history/asm2/.github/ISSUE_TEMPLATE/task.md |
| `.github/pull_request_template.md` | docs/history/asm2/.github/pull_request_template.md |
| `.github/workflows/deploy.yml` | Tham chiếu tại SHA nguồn |
| `.github/workflows/quality.yml` | .github/workflows/quality.yml |
| `.gitignore` | Hợp nhất |
| `.gitleaks.toml` | .gitleaks.toml |
| `.gitleaksignore` | Tham chiếu tại SHA nguồn |
| `AUTH-INTEGRATION.md` | docs/history/asm2/AUTH-INTEGRATION.md |
| `Caddyfile` | Caddyfile |
| `README.md` | docs/history/asm2/README.md |
| `apps/api/.gitkeep` | Thư mục API đã có mã nguồn |
| `apps/web/.gitkeep` | Thư mục web đã có mã nguồn |
| `apps/api/.dockerignore` | apps/api/.dockerignore |
| `apps/api/.gitattributes` | apps/api/.gitattributes |
| `apps/api/.oxlintrc.json` | apps/api/.oxlintrc.json |
| `apps/api/.prettierrc` | apps/api/.prettierrc |
| `apps/api/Dockerfile` | apps/api/Dockerfile |
| `apps/api/README.md` | apps/api/README.md |
| `apps/api/jest.config.ts` | apps/api/jest.config.ts |
| `apps/api/nest-cli.json` | apps/api/nest-cli.json |
| `apps/api/package-lock.json` | apps/api/package-lock.json |
| `apps/api/package.json` | apps/api/package.json |
| `apps/api/scripts/manifests/.gitkeep` | apps/api/scripts/manifests/.gitkeep |
| `apps/api/scripts/safe-catalog-rollback.mjs` | apps/api/scripts/safe-catalog-rollback.mjs |
| `apps/api/scripts/safe-env.mjs` | apps/api/scripts/safe-env.mjs |
| `apps/api/scripts/sync-catalog.mjs` | apps/api/scripts/sync-catalog.mjs |
| `apps/api/scripts/test-sync-catalog.mjs` | apps/api/scripts/test-sync-catalog.mjs |
| `apps/api/src/app.controller.spec.ts` | apps/api/src/app.controller.spec.ts |
| `apps/api/src/app.controller.ts` | apps/api/src/app.controller.ts |
| `apps/api/src/app.module.ts` | apps/api/src/app.module.ts |
| `apps/api/src/app.service.ts` | apps/api/src/app.service.ts |
| `apps/api/src/auth/auth.controller.ts` | apps/api/src/auth/auth.controller.ts |
| `apps/api/src/auth/auth.e2e.spec.ts` | apps/api/src/auth/auth.e2e.spec.ts |
| `apps/api/src/auth/auth.module.ts` | apps/api/src/auth/auth.module.ts |
| `apps/api/src/auth/auth.service.ts` | apps/api/src/auth/auth.service.ts |
| `apps/api/src/auth/current-user.decorator.ts` | apps/api/src/auth/current-user.decorator.ts |
| `apps/api/src/auth/dto/credentials.dto.ts` | apps/api/src/auth/dto/credentials.dto.ts |
| `apps/api/src/auth/jwt-auth.guard.ts` | apps/api/src/auth/jwt-auth.guard.ts |
| `apps/api/src/auth/jwt.config.spec.ts` | apps/api/src/auth/jwt.config.spec.ts |
| `apps/api/src/auth/jwt.config.ts` | apps/api/src/auth/jwt.config.ts |
| `apps/api/src/auth/jwt.strategy.ts` | apps/api/src/auth/jwt.strategy.ts |
| `apps/api/src/database.ts` | apps/api/src/database.ts |
| `apps/api/src/health.controller.spec.ts` | apps/api/src/health.controller.spec.ts |
| `apps/api/src/health.controller.ts` | apps/api/src/health.controller.ts |
| `apps/api/src/main.ts` | apps/api/src/main.ts |
| `apps/api/src/migrations/1731888000000-create-order-catalog.ts` | apps/api/src/migrations/1731888000000-create-order-catalog.ts |
| `apps/api/src/migrations/1731974400000-AddCustomizationAndNoteToOrderItems.spec.ts` | apps/api/src/migrations/1731974400000-AddCustomizationAndNoteToOrderItems.spec.ts |
| `apps/api/src/migrations/1731974400000-AddCustomizationAndNoteToOrderItems.ts` | apps/api/src/migrations/1731974400000-AddCustomizationAndNoteToOrderItems.ts |
| `apps/api/src/migrations/1732060800000-add-account-authentication.ts` | apps/api/src/migrations/1732060800000-add-account-authentication.ts |
| `apps/api/src/migrations/1732147200000-add-payments-and-stock-occ.spec.ts` | apps/api/src/migrations/1732147200000-add-payments-and-stock-occ.spec.ts |
| `apps/api/src/migrations/1732147200000-add-payments-and-stock-occ.ts` | apps/api/src/migrations/1732147200000-add-payments-and-stock-occ.ts |
| `apps/api/src/orders/dto/create-order-item.dto.ts` | apps/api/src/orders/dto/create-order-item.dto.ts |
| `apps/api/src/orders/dto/create-order.dto.ts` | apps/api/src/orders/dto/create-order.dto.ts |
| `apps/api/src/orders/entities/order-item.entity.ts` | apps/api/src/orders/entities/order-item.entity.ts |
| `apps/api/src/orders/entities/order.entity.ts` | apps/api/src/orders/entities/order.entity.ts |
| `apps/api/src/orders/orders.controller.ts` | apps/api/src/orders/orders.controller.ts |
| `apps/api/src/orders/orders.e2e.spec.ts` | apps/api/src/orders/orders.e2e.spec.ts |
| `apps/api/src/orders/orders.module.ts` | apps/api/src/orders/orders.module.ts |
| `apps/api/src/orders/orders.security.spec.ts` | apps/api/src/orders/orders.security.spec.ts |
| `apps/api/src/orders/orders.service.spec.ts` | apps/api/src/orders/orders.service.spec.ts |
| `apps/api/src/orders/orders.service.ts` | apps/api/src/orders/orders.service.ts |
| `apps/api/src/orders/state-machine/order-state-machine.ts` | apps/api/src/orders/state-machine/order-state-machine.ts |
| `apps/api/src/payments/dto/create-payment.dto.ts` | apps/api/src/payments/dto/create-payment.dto.ts |
| `apps/api/src/payments/entities/payment.entity.ts` | apps/api/src/payments/entities/payment.entity.ts |
| `apps/api/src/payments/mock-payment-gateway.service.ts` | apps/api/src/payments/mock-payment-gateway.service.ts |
| `apps/api/src/payments/payments-recovery.worker.ts` | apps/api/src/payments/payments-recovery.worker.ts |
| `apps/api/src/payments/payments.controller.ts` | apps/api/src/payments/payments.controller.ts |
| `apps/api/src/payments/payments.e2e.spec.ts` | apps/api/src/payments/payments.e2e.spec.ts |
| `apps/api/src/payments/payments.module.ts` | apps/api/src/payments/payments.module.ts |
| `apps/api/src/payments/payments.postgres.integration.spec.ts` | apps/api/src/payments/payments.postgres.integration.spec.ts |
| `apps/api/src/payments/payments.service.spec.ts` | apps/api/src/payments/payments.service.spec.ts |
| `apps/api/src/payments/payments.service.ts` | apps/api/src/payments/payments.service.ts |
| `apps/api/src/prepare-database.ts` | apps/api/src/prepare-database.ts |
| `apps/api/src/products/dto/create-product.dto.ts` | apps/api/src/products/dto/create-product.dto.ts |
| `apps/api/src/products/dto/update-product.dto.ts` | apps/api/src/products/dto/update-product.dto.ts |
| `apps/api/src/products/entities/product.entity.ts` | apps/api/src/products/entities/product.entity.ts |
| `apps/api/src/products/guards/catalog-admin.guard.ts` | apps/api/src/products/guards/catalog-admin.guard.ts |
| `apps/api/src/products/products-security.spec.ts` | apps/api/src/products/products-security.spec.ts |
| `apps/api/src/products/products-seed.service.ts` | apps/api/src/products/products-seed.service.ts |
| `apps/api/src/products/products.controller.spec.ts` | apps/api/src/products/products.controller.spec.ts |
| `apps/api/src/products/products.controller.ts` | apps/api/src/products/products.controller.ts |
| `apps/api/src/products/products.e2e.spec.ts` | apps/api/src/products/products.e2e.spec.ts |
| `apps/api/src/products/products.module.ts` | apps/api/src/products/products.module.ts |
| `apps/api/src/products/products.seed.ts` | apps/api/src/products/products.seed.ts |
| `apps/api/src/products/products.service.spec.ts` | apps/api/src/products/products.service.spec.ts |
| `apps/api/src/products/products.service.ts` | apps/api/src/products/products.service.ts |
| `apps/api/src/users/entities/user.entity.ts` | apps/api/src/users/entities/user.entity.ts |
| `apps/api/test/app.e2e-spec.ts` | apps/api/test/app.e2e-spec.ts |
| `apps/api/test/jest-e2e.json` | apps/api/test/jest-e2e.json |
| `apps/api/tsconfig.build.json` | apps/api/tsconfig.build.json |
| `apps/api/tsconfig.json` | apps/api/tsconfig.json |
| `apps/web/.dockerignore` | apps/web/.dockerignore |
| `apps/web/.gitignore` | apps/web/.gitignore |
| `apps/web/Dockerfile` | apps/web/Dockerfile |
| `apps/web/README.md` | apps/web/README.md |
| `apps/web/eslint.config.mjs` | apps/web/eslint.config.mjs |
| `apps/web/jest.config.mjs` | apps/web/jest.config.mjs |
| `apps/web/jest.setup.ts` | apps/web/jest.setup.ts |
| `apps/web/next.config.ts` | apps/web/next.config.ts |
| `apps/web/package-lock.json` | apps/web/package-lock.json |
| `apps/web/package.json` | apps/web/package.json |
| `apps/web/postcss.config.mjs` | apps/web/postcss.config.mjs |
| `apps/web/public/file.svg` | apps/web/public/file.svg |
| `apps/web/public/globe.svg` | apps/web/public/globe.svg |
| `apps/web/public/next.svg` | apps/web/public/next.svg |
| `apps/web/public/vercel.svg` | apps/web/public/vercel.svg |
| `apps/web/public/window.svg` | apps/web/public/window.svg |
| `apps/web/src/app/api-url.ts` | apps/web/src/app/api-url.ts |
| `apps/web/src/app/favicon.ico` | apps/web/src/app/favicon.ico |
| `apps/web/src/app/globals.css` | apps/web/src/app/globals.css |
| `apps/web/src/app/layout.tsx` | apps/web/src/app/layout.tsx |
| `apps/web/src/app/menu/menu-controller.mjs` | apps/web/src/app/menu/menu-controller.mjs |
| `apps/web/src/app/menu/menu.module.css` | apps/web/src/app/menu/menu.module.css |
| `apps/web/src/app/menu/page.tsx` | apps/web/src/app/menu/page.tsx |
| `apps/web/src/app/menu/products.mjs` | apps/web/src/app/menu/products.mjs |
| `apps/web/src/app/menu/session-cart.ts` | apps/web/src/app/menu/session-cart.ts |
| `apps/web/src/app/page.module.css` | apps/web/src/app/page.module.css |
| `apps/web/src/app/page.tsx` | apps/web/src/app/page.tsx |
| `apps/web/src/components/AccountScreen.tsx` | apps/web/src/components/AccountScreen.tsx |
| `apps/web/src/components/AuthModal.tsx` | apps/web/src/components/AuthModal.tsx |
| `apps/web/src/components/CartDrawer.tsx` | apps/web/src/components/CartDrawer.tsx |
| `apps/web/src/components/CheckoutScreen.tsx` | apps/web/src/components/CheckoutScreen.tsx |
| `apps/web/src/components/Header.tsx` | apps/web/src/components/Header.tsx |
| `apps/web/src/components/HomeScreen.tsx` | apps/web/src/components/HomeScreen.tsx |
| `apps/web/src/components/MenuScreen.tsx` | apps/web/src/components/MenuScreen.tsx |
| `apps/web/src/components/OrderConfirmation.tsx` | apps/web/src/components/OrderConfirmation.tsx |
| `apps/web/src/components/OrderHistory.tsx` | apps/web/src/components/OrderHistory.tsx |
| `apps/web/src/components/ProductModal.tsx` | apps/web/src/components/ProductModal.tsx |
| `apps/web/src/components/Toast.tsx` | apps/web/src/components/Toast.tsx |
| `apps/web/tests/menu-modal-flow.test.mjs` | apps/web/tests/menu-modal-flow.test.mjs |
| `apps/web/tests/menu-page.test.tsx` | apps/web/tests/menu-page.test.tsx |
| `apps/web/tests/order-history.test.tsx` | apps/web/tests/order-history.test.tsx |
| `apps/web/tests/products.test.mjs` | apps/web/tests/products.test.mjs |
| `apps/web/tests/review-fixes.test.tsx` | apps/web/tests/review-fixes.test.tsx |
| `apps/web/tests/ui-v2-features.test.tsx` | apps/web/tests/ui-v2-features.test.tsx |
| `apps/web/tsconfig.json` | apps/web/tsconfig.json |
| `compose.test.yml` | compose.test.yml |
| `docker-compose.prod.yml` | compose.staging.yml |
| `docker-compose.yml` | docker-compose.yml |
| `docs/README.md` | docs/history/asm2/docs/README.md |
| `docs/architecture/DeploymentDiagram.puml` | docs/history/asm2/docs/architecture/DeploymentDiagram.puml |
| `docs/architecture/DeploymentDiagram.svg` | docs/history/asm2/docs/architecture/DeploymentDiagram.svg |
| `docs/architecture/README.md` | docs/history/asm2/docs/architecture/README.md |
| `docs/architecture/adr/README.md` | docs/history/asm2/docs/architecture/adr/README.md |
| `docs/architecture/adr/adr/001-modular-monolith.md` | docs/history/asm2/docs/architecture/adr/adr/001-modular-monolith.md |
| `docs/architecture/adr/adr/002-postgresql-migration.md` | docs/history/asm2/docs/architecture/adr/adr/002-postgresql-migration.md |
| `docs/architecture/adr/adr/003-mock-payment.md` | docs/history/asm2/docs/architecture/adr/adr/003-mock-payment.md |
| `docs/architecture/adr/adr/004-logging-healthcheck.md` | docs/history/asm2/docs/architecture/adr/adr/004-logging-healthcheck.md |
| `docs/architecture/adr/adr/005-configuration-management.md` | docs/history/asm2/docs/architecture/adr/adr/005-configuration-management.md |
| `docs/architecture/adr/adr/006-orm-migration-prisma.md` | docs/history/asm2/docs/architecture/adr/adr/006-orm-migration-prisma.md |
| `docs/architecture/adr/adr/007-aws-lightsail-deployment.md` | docs/history/asm2/docs/architecture/adr/adr/007-aws-lightsail-deployment.md |
| `docs/audits/ASM2-FINAL-ACCEPTANCE-REPORT.md` | docs/history/asm2/docs/audits/ASM2-FINAL-ACCEPTANCE-REPORT.md |
| `docs/audits/asm2-cross-layer-consistency.md` | docs/history/asm2/docs/audits/asm2-cross-layer-consistency.md |
| `docs/audits/asm2-final-baseline.md` | docs/history/asm2/docs/audits/asm2-final-baseline.md |
| `docs/audits/asm2-gap-register.md` | docs/history/asm2/docs/audits/asm2-gap-register.md |
| `docs/audits/pr44-final-acceptance.md` | docs/history/asm2/docs/audits/pr44-final-acceptance.md |
| `docs/audits/task-5-4-3-evidence.md` | docs/history/asm2/docs/audits/task-5-4-3-evidence.md |
| `docs/audits/task2-implementation-findings.md` | docs/history/asm2/docs/audits/task2-implementation-findings.md |
| `docs/audits/task2-to-task3-gap-audit.md` | docs/history/asm2/docs/audits/task2-to-task3-gap-audit.md |
| `docs/audits/task2-uml-acceptance.md` | docs/history/asm2/docs/audits/task2-uml-acceptance.md |
| `docs/backlog/product-backlog.md` | docs/history/asm2/docs/backlog/product-backlog.md |
| `docs/backlog/sprint-1.md` | docs/history/asm2/docs/backlog/sprint-1.md |
| `docs/backlog/sprint-2.md` | docs/history/asm2/docs/backlog/sprint-2.md |
| `docs/branching-strategy.md` | docs/history/asm2/docs/branching-strategy.md |
| `docs/commit-convention.md` | docs/history/asm2/docs/commit-convention.md |
| `docs/definition-of-done.md` | docs/history/asm2/docs/definition-of-done.md |
| `docs/deployment/brewlite-swe-duckdns.jpg` | Tham chiếu tại SHA nguồn |
| `docs/deployment/brewlite-swe-free-domain-report.md` | Tham chiếu tại SHA nguồn |
| `docs/deployment/deployment-guide.md` | Tham chiếu tại SHA nguồn |
| `docs/deployment/final-production-acceptance-2026-11-21.md` | Tham chiếu tại SHA nguồn |
| `docs/deployment/github-environment-setup.md` | Tham chiếu tại SHA nguồn |
| `docs/deployment/production-prerequisites.md` | Tham chiếu tại SHA nguồn |
| `docs/deployment/production-readiness-report.md` | Tham chiếu tại SHA nguồn |
| `docs/deployment/production-release-checklist.md` | Tham chiếu tại SHA nguồn |
| `docs/deployment/production-release-runbook.md` | Tham chiếu tại SHA nguồn |
| `docs/deployment/production-verification-report.md` | Tham chiếu tại SHA nguồn |
| `docs/deployment/rollback-guide.md` | Tham chiếu tại SHA nguồn |
| `docs/diagrams/.gitattributes` | docs/history/asm2/docs/diagrams/.gitattributes |
| `docs/diagrams/2.1-Activity-UC04.pdf` | docs/history/asm2/docs/diagrams/2.1-Activity-UC04.pdf |
| `docs/diagrams/2.1-Activity-UC04.png` | docs/history/asm2/docs/diagrams/2.1-Activity-UC04.png |
| `docs/diagrams/2.1-Activity-UC04.puml` | docs/history/asm2/docs/diagrams/2.1-Activity-UC04.puml |
| `docs/diagrams/2.1-Activity-UC04.svg` | docs/history/asm2/docs/diagrams/2.1-Activity-UC04.svg |
| `docs/diagrams/2.1-Activity-UC10.pdf` | docs/history/asm2/docs/diagrams/2.1-Activity-UC10.pdf |
| `docs/diagrams/2.1-Activity-UC10.png` | docs/history/asm2/docs/diagrams/2.1-Activity-UC10.png |
| `docs/diagrams/2.1-Activity-UC10.puml` | docs/history/asm2/docs/diagrams/2.1-Activity-UC10.puml |
| `docs/diagrams/2.1-Activity-UC10.svg` | docs/history/asm2/docs/diagrams/2.1-Activity-UC10.svg |
| `docs/diagrams/2.1-Activity-Unified.pdf` | docs/history/asm2/docs/diagrams/2.1-Activity-Unified.pdf |
| `docs/diagrams/2.1-Activity-Unified.png` | docs/history/asm2/docs/diagrams/2.1-Activity-Unified.png |
| `docs/diagrams/2.1-Activity-Unified.puml` | docs/history/asm2/docs/diagrams/2.1-Activity-Unified.puml |
| `docs/diagrams/2.1-Activity-Unified.svg` | docs/history/asm2/docs/diagrams/2.1-Activity-Unified.svg |
| `docs/diagrams/2.2-Sequence-UC04.pdf` | docs/history/asm2/docs/diagrams/2.2-Sequence-UC04.pdf |
| `docs/diagrams/2.2-Sequence-UC04.png` | docs/history/asm2/docs/diagrams/2.2-Sequence-UC04.png |
| `docs/diagrams/2.2-Sequence-UC04.puml` | docs/history/asm2/docs/diagrams/2.2-Sequence-UC04.puml |
| `docs/diagrams/2.2-Sequence-UC04.svg` | docs/history/asm2/docs/diagrams/2.2-Sequence-UC04.svg |
| `docs/diagrams/2.2-Sequence-UC10.pdf` | docs/history/asm2/docs/diagrams/2.2-Sequence-UC10.pdf |
| `docs/diagrams/2.2-Sequence-UC10.png` | docs/history/asm2/docs/diagrams/2.2-Sequence-UC10.png |
| `docs/diagrams/2.2-Sequence-UC10.puml` | docs/history/asm2/docs/diagrams/2.2-Sequence-UC10.puml |
| `docs/diagrams/2.2-Sequence-UC10.svg` | docs/history/asm2/docs/diagrams/2.2-Sequence-UC10.svg |
| `docs/diagrams/2.2-Sequence-Unified.pdf` | docs/history/asm2/docs/diagrams/2.2-Sequence-Unified.pdf |
| `docs/diagrams/2.2-Sequence-Unified.png` | docs/history/asm2/docs/diagrams/2.2-Sequence-Unified.png |
| `docs/diagrams/2.2-Sequence-Unified.puml` | docs/history/asm2/docs/diagrams/2.2-Sequence-Unified.puml |
| `docs/diagrams/2.2-Sequence-Unified.svg` | docs/history/asm2/docs/diagrams/2.2-Sequence-Unified.svg |
| `docs/diagrams/2.3-Class-Domain.mmd` | docs/history/asm2/docs/diagrams/2.3-Class-Domain.mmd |
| `docs/diagrams/2.3-Class-Domain.svg` | docs/history/asm2/docs/diagrams/2.3-Class-Domain.svg |
| `docs/document-control.md` | docs/history/asm2/docs/document-control.md |
| `docs/final-handover-report.md` | docs/history/asm2/docs/final-handover-report.md |
| `docs/github-setup.md` | docs/history/asm2/docs/github-setup.md |
| `docs/handover/clean-clone-acceptance.md` | docs/history/asm2/docs/handover/clean-clone-acceptance.md |
| `docs/handover/sprint-review-retrospective.md` | docs/history/asm2/docs/handover/sprint-review-retrospective.md |
| `docs/releases/v1.0.0.md` | docs/history/asm2/docs/releases/v1.0.0.md |
| `docs/requirements/context-and-scope.md` | docs/history/asm2/docs/requirements/context-and-scope.md |
| `docs/requirements/srs.md` | docs/history/asm2/docs/requirements/srs.md |
| `docs/requirements/task1-final-audit.md` | docs/history/asm2/docs/requirements/task1-final-audit.md |
| `docs/requirements/use-case-overview.puml` | docs/history/asm2/docs/requirements/use-case-overview.puml |
| `docs/requirements/use-case-overview.svg` | docs/history/asm2/docs/requirements/use-case-overview.svg |
| `docs/requirements/use-case-place-order.md` | docs/history/asm2/docs/requirements/use-case-place-order.md |
| `docs/requirements/use-case-place-order.puml` | docs/history/asm2/docs/requirements/use-case-place-order.puml |
| `docs/requirements/use-case-place-order.svg` | docs/history/asm2/docs/requirements/use-case-place-order.svg |
| `docs/requirements/use-cases.md` | docs/history/asm2/docs/requirements/use-cases.md |
| `docs/security/final-secrets-audit.md` | docs/history/asm2/docs/security/final-secrets-audit.md |
| `docs/task-4.1-verification.md` | docs/history/asm2/docs/task-4.1-verification.md |
| `docs/task-4.4-ci-verification.md` | docs/history/asm2/docs/task-4.4-ci-verification.md |
| `docs/task-5-2-completion-report.md` | docs/history/asm2/docs/task-5-2-completion-report.md |
| `docs/task-5-3-completion-report.md` | docs/history/asm2/docs/task-5-3-completion-report.md |
| `docs/testing/postman-local-guide.md` | docs/history/asm2/docs/testing/postman-local-guide.md |
| `docs/testing/screenshots/01-menu-discovery.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/screenshots/02-customizer-modal.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/screenshots/03-cart-drawer.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/screenshots/04-auth-modal.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/screenshots/05-checkout-flow.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/screenshots/06-pickup-ticket.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/screenshots/07-order-history.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/task-5-2-evidence/01-menu-discovery.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/task-5-2-evidence/02-customizer-modal.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/task-5-2-evidence/03-cart-drawer.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/task-5-2-evidence/04-auth-modal.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/task-5-2-evidence/05-checkout-flow.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/task-5-2-evidence/06-pickup-ticket.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/task-5-2-evidence/07-order-history.png` | Tham chiếu tại SHA nguồn |
| `docs/testing/task-5-2-evidence/acceptance.txt` | Tham chiếu tại SHA nguồn |
| `docs/testing/task-5-2.md` | docs/history/asm2/docs/testing/task-5-2.md |
| `docs/traceability-matrix.md` | docs/history/asm2/docs/traceability-matrix.md |
| `docs/ui/assets/01-menu-discovery.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/assets/02-customizer-modal.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/assets/03-cart-drawer.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/assets/04-auth-modal.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/assets/05-checkout-flow.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/assets/06-pickup-ticket.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/assets/07-order-history.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/assets/08-loyalty-account.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/figma-design-spec.md` | docs/history/asm2/docs/ui/figma-design-spec.md |
| `docs/ui/figma-ui-restoration-plan.md` | docs/history/asm2/docs/ui/figma-ui-restoration-plan.md |
| `docs/ui/restoration-evidence/01-menu-desktop.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/restoration-evidence/02-menu-mobile.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/restoration-evidence/03-customizer-modal.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/restoration-evidence/04-cart-drawer.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/restoration-evidence/05-auth-modal.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/restoration-evidence/06-checkout-flow.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/restoration-evidence/07-order-confirmation.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/restoration-evidence/08-order-history.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/restoration-evidence/09-account-screen.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/v2-evidence/ui-v2-01-home-hero-desktop.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/v2-evidence/ui-v2-02-home-full-desktop.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/v2-evidence/ui-v2-03-menu-catalog-desktop.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/v2-evidence/ui-v2-04-category-filter-fruit-tea.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/v2-evidence/ui-v2-05-modal-in-stock.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/v2-evidence/ui-v2-06-modal-out-of-stock.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/v2-evidence/ui-v2-07-modal-low-stock.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/v2-evidence/ui-v2-08-home-mobile.png` | Tham chiếu tại SHA nguồn |
| `docs/ui/v2-evidence/ui-v2-09-menu-mobile.png` | Tham chiếu tại SHA nguồn |
| `postman/BrewLite-ASM2-Local.postman_collection.json` | postman/BrewLite-ASM2-Local.postman_collection.json |
| `postman/BrewLite-Local.postman_environment.json` | postman/BrewLite-Local.postman_environment.json |
| `scripts/README.md` | Tham chiếu tại SHA nguồn |
| `scripts/backup-db.mjs` | scripts/backup-db.mjs |
| `scripts/capture-restoration-evidence.mjs` | Tham chiếu tại SHA nguồn |
| `scripts/capture-ui-v2-evidence.mjs` | Tham chiếu tại SHA nguồn |
| `scripts/deployment-state.mjs` | Tham chiếu tại SHA nguồn |
| `scripts/e2e-mvp-acceptance.mjs` | scripts/e2e-mvp-acceptance.mjs |
| `scripts/e2e-security-exceptions.mjs` | scripts/e2e-security-exceptions.mjs |
| `scripts/env-safety.mjs` | scripts/env-safety.mjs |
| `scripts/isolated-test-compose.mjs` | scripts/isolated-test-compose.mjs |
| `scripts/manifests/.gitkeep` | scripts/manifests/.gitkeep |
| `scripts/package-lock.json` | scripts/package-lock.json |
| `scripts/package.json` | scripts/package.json |
| `scripts/render-activity-uc04.py` | scripts/render-activity-uc04.py |
| `scripts/render-use-case-overview.py` | scripts/render-use-case-overview.py |
| `scripts/restore-db.mjs` | scripts/restore-db.mjs |
| `scripts/rollback.mjs` | Tham chiếu tại SHA nguồn |
| `scripts/rollout-production.sh` | Tham chiếu tại SHA nguồn |
| `scripts/safe-catalog-rollback.mjs` | scripts/safe-catalog-rollback.mjs |
| `scripts/safe-env.mjs` | scripts/safe-env.mjs |
| `scripts/smoke-test.mjs` | scripts/smoke-test.mjs |
| `scripts/sync-catalog.mjs` | scripts/sync-catalog.mjs |
| `scripts/test-compose.mjs` | scripts/test-compose.mjs |
| `scripts/test-deployment-scripts.mjs` | Tham chiếu tại SHA nguồn |
| `scripts/test-env-safety.mjs` | scripts/test-env-safety.mjs |
| `scripts/test-production-rollout.sh` | Tham chiếu tại SHA nguồn |
| `scripts/test-sync-catalog.mjs` | scripts/test-sync-catalog.mjs |
| `scripts/verify-production-output.sh` | Tham chiếu tại SHA nguồn |
