import { createApplication, resend } from "@specific-dev/framework";
import * as appSchema from './db/schema/schema.js';
import * as authSchema from './db/schema/auth-schema.js';
import { registerProfileRoutes } from './routes/profile.js';
import { registerIncomeSourcesRoutes } from './routes/income-sources.js';
import { registerBudgetRoutes } from './routes/budget.js';
import { registerBillsRoutes } from './routes/bills.js';
import { registerPaycheckCyclesRoutes } from './routes/paycheck-cycles.js';
import { registerExpensesRoutes } from './routes/expenses.js';
import { registerSavingsRoutes } from './routes/savings.js';
import { registerHomeRoute } from './routes/home.js';

const schema = { ...appSchema, ...authSchema };

export const app = await createApplication(schema);

export type App = typeof app;

app.withAuth({
  emailAndPassword: {
    sendResetPassword: async ({ user, url }) => {
      resend.emails.send({
        from: 'Still Good <noreply@example.com>',
        to: user.email,
        subject: 'Reset your password',
        html: `<p>Click to reset your password: <a href="${url}">${url}</a></p>`,
      });
    },
  },
});

registerProfileRoutes(app, app.fastify);
registerIncomeSourcesRoutes(app, app.fastify);
registerBudgetRoutes(app, app.fastify);
registerBillsRoutes(app, app.fastify);
registerPaycheckCyclesRoutes(app, app.fastify);
registerExpensesRoutes(app, app.fastify);
registerSavingsRoutes(app, app.fastify);
registerHomeRoute(app, app.fastify);

await app.run();
app.logger.info('Application running');
