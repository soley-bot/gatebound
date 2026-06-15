const fs = require('fs');
const path = require('path');

const root = process.cwd();
const androidMain = path.join(root, 'android', 'app', 'src', 'main');
const checks = [
  {
    file: path.join(androidMain, 'AndroidManifest.xml'),
    patterns: [
      'GateboundWidgetProvider',
      'android.appwidget.action.APPWIDGET_UPDATE',
      '@xml/gatebound_return_gate_widget_info',
    ],
  },
  {
    file: path.join(androidMain, 'java', 'com', 'gatebound', 'app', 'GateboundWidgetProvider.java'),
    patterns: [
      'extends AppWidgetProvider',
      'RemoteViews',
      'gatebound_return_gate_widget',
    ],
  },
  {
    file: path.join(androidMain, 'res', 'xml', 'gatebound_return_gate_widget_info.xml'),
    patterns: [
      '<appwidget-provider',
      '@layout/gatebound_return_gate_widget',
      'android:widgetCategory="home_screen"',
    ],
  },
  {
    file: path.join(androidMain, 'res', 'layout', 'gatebound_return_gate_widget.xml'),
    patterns: [
      'gatebound_widget_root',
      'Return Gate',
      'OPEN GATE',
    ],
  },
  {
    file: path.join(androidMain, 'res', 'drawable', 'gatebound_widget_background.xml'),
    patterns: [
      '<shape',
      '#020617',
      '#38BDF8',
    ],
  },
];

const failures = [];

for (const check of checks) {
  if (!fs.existsSync(check.file)) {
    failures.push(`Missing ${path.relative(root, check.file)}`);
    continue;
  }

  const contents = fs.readFileSync(check.file, 'utf8');

  for (const pattern of check.patterns) {
    if (!contents.includes(pattern)) {
      failures.push(`${path.relative(root, check.file)} does not include ${pattern}`);
    }
  }
}

if (failures.length > 0) {
  console.error('Android widget verification failed:');
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exit(1);
}

console.log('Android widget registration verified.');
