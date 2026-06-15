const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const WIDGET_PROVIDER_CLASS = 'GateboundWidgetProvider';
const WIDGET_LAYOUT_NAME = 'gatebound_return_gate_widget';
const WIDGET_INFO_NAME = 'gatebound_return_gate_widget_info';
const WIDGET_BACKGROUND_NAME = 'gatebound_widget_background';

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeFile(filePath, contents) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, contents);
}

function withGateboundAndroidHomeWidget(config) {
  config = withAndroidManifest(config, (manifestConfig) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(manifestConfig.modResults);
    const receivers = application.receiver ?? [];

    application.receiver = receivers.filter((receiver) => receiver.$?.['android:name'] !== `.${WIDGET_PROVIDER_CLASS}`);
    application.receiver.push({
      $: {
        'android:name': `.${WIDGET_PROVIDER_CLASS}`,
        'android:exported': 'true',
        'android:label': 'Gatebound Return Gate',
      },
      'intent-filter': [
        {
          action: [
            {
              $: {
                'android:name': 'android.appwidget.action.APPWIDGET_UPDATE',
              },
            },
          ],
        },
      ],
      'meta-data': [
        {
          $: {
            'android:name': 'android.appwidget.provider',
            'android:resource': `@xml/${WIDGET_INFO_NAME}`,
          },
        },
      ],
    });

    return manifestConfig;
  });

  return withDangerousMod(config, ['android', (modConfig) => {
    const androidRoot = modConfig.modRequest.platformProjectRoot;
    const packageName = modConfig.android?.package;

    if (!packageName) {
      throw new Error('Gatebound Android widget requires expo.android.package to be set.');
    }

    const mainRoot = path.join(androidRoot, 'app', 'src', 'main');
    const packageRoot = path.join(mainRoot, 'java', ...packageName.split('.'));

    writeFile(
      path.join(packageRoot, `${WIDGET_PROVIDER_CLASS}.java`),
      buildWidgetProviderJava(packageName),
    );
    writeFile(
      path.join(mainRoot, 'res', 'layout', `${WIDGET_LAYOUT_NAME}.xml`),
      buildWidgetLayoutXml(),
    );
    writeFile(
      path.join(mainRoot, 'res', 'xml', `${WIDGET_INFO_NAME}.xml`),
      buildWidgetInfoXml(),
    );
    writeFile(
      path.join(mainRoot, 'res', 'drawable', `${WIDGET_BACKGROUND_NAME}.xml`),
      buildWidgetBackgroundXml(),
    );

    return modConfig;
  }]);
}

function buildWidgetProviderJava(packageName) {
  return `package ${packageName};

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

public class ${WIDGET_PROVIDER_CLASS} extends AppWidgetProvider {
  @Override
  public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
    for (int appWidgetId : appWidgetIds) {
      updateAppWidget(context, appWidgetManager, appWidgetId);
    }
  }

  private static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.${WIDGET_LAYOUT_NAME});
    Intent launchIntent = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());

    if (launchIntent != null) {
      launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
      PendingIntent pendingIntent = PendingIntent.getActivity(
        context,
        appWidgetId,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
      );
      views.setOnClickPendingIntent(R.id.gatebound_widget_root, pendingIntent);
      views.setOnClickPendingIntent(R.id.gatebound_widget_action, pendingIntent);
    }

    appWidgetManager.updateAppWidget(appWidgetId, views);
  }
}
`;
}

function buildWidgetLayoutXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:id="@+id/gatebound_widget_root"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/${WIDGET_BACKGROUND_NAME}"
  android:gravity="center_vertical"
  android:orientation="vertical"
  android:padding="14dp">

  <TextView
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:fontFamily="sans-serif-condensed"
    android:includeFontPadding="false"
    android:letterSpacing="0.12"
    android:text="GATEBOUND"
    android:textAllCaps="true"
    android:textColor="#7DD3FC"
    android:textSize="11sp"
    android:textStyle="bold" />

  <TextView
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:layout_marginTop="8dp"
    android:ellipsize="end"
    android:fontFamily="sans-serif-condensed"
    android:includeFontPadding="false"
    android:maxLines="2"
    android:text="Return Gate"
    android:textColor="#E0F2FE"
    android:textSize="24sp"
    android:textStyle="bold" />

  <TextView
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:layout_marginTop="6dp"
    android:ellipsize="end"
    android:maxLines="2"
    android:text="Open today's quest and keep the streak alive."
    android:textColor="#BAE6FD"
    android:textSize="13sp" />

  <TextView
    android:id="@+id/gatebound_widget_action"
    android:layout_width="wrap_content"
    android:layout_height="wrap_content"
    android:layout_marginTop="12dp"
    android:background="#38BDF8"
    android:fontFamily="sans-serif-condensed"
    android:includeFontPadding="false"
    android:minHeight="32dp"
    android:paddingLeft="12dp"
    android:paddingTop="8dp"
    android:paddingRight="12dp"
    android:paddingBottom="8dp"
    android:text="OPEN GATE"
    android:textAllCaps="true"
    android:textColor="#082F49"
    android:textSize="11sp"
    android:textStyle="bold" />
</LinearLayout>
`;
}

function buildWidgetInfoXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:description="@string/app_name"
  android:initialLayout="@layout/${WIDGET_LAYOUT_NAME}"
  android:minWidth="180dp"
  android:minHeight="110dp"
  android:previewLayout="@layout/${WIDGET_LAYOUT_NAME}"
  android:resizeMode="horizontal|vertical"
  android:targetCellWidth="3"
  android:targetCellHeight="2"
  android:updatePeriodMillis="0"
  android:widgetCategory="home_screen" />
`;
}

function buildWidgetBackgroundXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
  android:shape="rectangle">
  <solid android:color="#020617" />
  <stroke
    android:width="1dp"
    android:color="#38BDF8" />
  <corners android:radius="18dp" />
</shape>
`;
}

module.exports = withGateboundAndroidHomeWidget;
