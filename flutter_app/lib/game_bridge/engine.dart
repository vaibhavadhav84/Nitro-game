import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:sensors_plus/sensors_plus.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';

typedef Event = Map<String, dynamic>;

abstract interface class RaceEngine {
  Widget viewport();
  Future<void> load(void Function(Event) onEvent);
  Future<void> send(Event message);
  void dispose();
}

class LocalEngine implements RaceEngine {
  late final WebViewController controller;
  StreamSubscription<AccelerometerEvent>? _tilt;
  bool _disposed = false;
  @override
  Future<void> load(void Function(Event) onEvent) async {
    final params = defaultTargetPlatform == TargetPlatform.iOS
        ? WebKitWebViewControllerCreationParams(
            allowsInlineMediaPlayback: true,
            mediaTypesRequiringUserAction: const {},
          )
        : const PlatformWebViewControllerCreationParams();
    controller = WebViewController.fromPlatformCreationParams(params);
    final platform = controller.platform;
    if (platform is AndroidWebViewController) {
      await platform.setMediaPlaybackRequiresUserGesture(false);
    }
    await controller.setJavaScriptMode(JavaScriptMode.unrestricted);
    await controller.setBackgroundColor(const Color(0xff0e0c1c));
    await controller.enableZoom(false);
    await controller.setNavigationDelegate(
      NavigationDelegate(
        onWebResourceError: (e) {
          if (!_disposed && e.isForMainFrame == true) {
            _stopTilt();
            onEvent({'type': 'error', 'message': e.description});
          }
        },
      ),
    );
    await controller.addJavaScriptChannel(
      'Apex',
      onMessageReceived: (message) {
        if (_disposed) return;
        final data = jsonDecode(message.message) as Event;
        if (['finish', 'quit', 'error'].contains(data['type'])) _stopTilt();
        onEvent(data);
      },
    );
    await controller.loadFlutterAsset('assets/game/apex.html');
  }

  void _stopTilt() {
    _tilt?.cancel();
    _tilt = null;
  }

  @override
  Future<void> send(Event message) async {
    if (_disposed) return;
    if (message['type'] == 'race') {
      _stopTilt();
      if (message['control'] == 1) {
        double filtered = 0;
        _tilt =
            accelerometerEventStream(
              samplingPeriod: const Duration(milliseconds: 32),
            ).listen(
              (a) {
                final tilt = (a.x < 0 ? -1 : 1) * a.y / 9.81;
                filtered += (tilt - filtered) * .32;
                send({'type': 'tilt', 'value': filtered});
              },
              onError: (_) {
                send({'type': 'touch'});
              },
            );
      }
    }
    await controller.runJavaScript('window.receive(${jsonEncode(message)})');
  }

  @override
  Widget viewport() =>
      WebViewWidget(key: ObjectKey(controller), controller: controller);
  @override
  void dispose() {
    _disposed = true;
    _stopTilt();
  }
}
