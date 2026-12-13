import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AiModule } from './ai/ai.module';
import { ChatModule } from './chat/chat.module';
import { DevModule } from './dev/dev.module';
import { ExportModule } from './export/export.module';
import { IdentityModule } from './identity/identity.module';
import { AgentModule } from './agent/agent.module';
import { AutomationModule } from './automation/automation.module';
import { BillingModule } from './billing/billing.module';
import { ExperienceModule } from './experience/experience.module';
import { ExtensionsModule } from './extensions/extensions.module';
import { HomeModule } from './home/home.module';
import { LifeModule } from './life/life.module';
import { MemoryModule } from './memory/memory.module';
import { ModulesModule } from './modules/modules.module';
import { PersonalModule } from './personal/personal.module';
import { ReleaseModule } from './release/release.module';
import { SensitiveModule } from './sensitive/sensitive.module';
import { SecurityModule } from './security/security.module';
import { StudioModule } from './studio/studio.module';
import { SuggestModule } from './suggest/suggest.module';
import { UiSchemaModule } from './ui-schema/ui-schema.module';
import { GenUiModule } from './genui/genui.module';
import { WorkflowModule } from './workflow/workflow.module';

@Module({
  imports: [
    DevModule,
    IdentityModule,
    ExportModule,
    AiModule,
    ChatModule,
    UiSchemaModule,
    GenUiModule,
    LifeModule,
    HomeModule,
    SensitiveModule,
    PersonalModule,
    MemoryModule,
    SuggestModule,
    ExperienceModule,
    ModulesModule,
    StudioModule,
    AgentModule,
    WorkflowModule,
    AutomationModule,
    ExtensionsModule,
    SecurityModule,
    BillingModule,
    ReleaseModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

