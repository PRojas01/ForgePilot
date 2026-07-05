module.exports = {
  name: 'reporting',

  trigger: {
    events: ['report.scheduled', 'report.on-demand', 'report.distribute'],
    source: 'command.report.*'
  },

  action: async (payload, context) => {
    const { event, data, timestamp } = payload;

    switch (event) {
      case 'report.scheduled':
      case 'report.on-demand':
        const reportData = await context.dataSource.query(data.reportType, data.params);
        const rendered = await context.renderer.render(data.reportType, reportData, data.format);

        if (data.distribute !== false) {
          await context.distributor.send({
            to: data.recipients || context.getDefaultRecipients(data.reportType),
            subject: `Report: ${data.reportType} - ${data.params.period || timestamp}`,
            attachments: [{ name: `report.${data.format}`, content: rendered }]
          });
        }

        await context.archive.store({
          reportType: data.reportType,
          generatedAt: timestamp,
          format: data.format,
          content: rendered,
          expiresAt: timestamp + context.config.retentionDays * 86400000
        });
        break;

      case 'report.distribute':
        await context.distributor.send({
          to: data.recipients,
          subject: data.subject,
          body: data.body,
          attachments: data.attachments
        });
        break;
    }

    return { processed: true, event, timestamp };
  }
};
