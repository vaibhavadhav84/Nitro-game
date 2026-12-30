import 'package:flutter/widgets.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:velocity/main.dart';
import 'package:velocity/services/profile.dart';
import 'package:velocity/game_bridge/engine.dart';

class TestEngine implements RaceEngine {
  late void Function(Event) publish;
  List<Event> sent = [];
  @override
  Future<void> load(void Function(Event) onEvent) async {
    publish = onEvent;
  }

  @override
  Widget viewport() => const SizedBox.expand();
  @override
  Future<void> send(Event message) async {
    sent.add(message);
  }

  @override
  void dispose() {}
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    await (FontLoader(
      'Barlow',
    )..addFont(rootBundle.load('assets/Barlow-SemiBold.ttf'))).load();
    await (FontLoader('Grid')..addFont(
          rootBundle.load('assets/BarlowCondensed-ExtraBoldItalic.ttf'),
        ))
        .load();
  });
  for (final size in [const Size(852, 393), const Size(720, 480)]) {
    testWidgets(
      'garage, controls, race, result, save, restart and exit at $size',
      (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = size;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        SharedPreferences.setMockInitialValues({});
        final prefs = await SharedPreferences.getInstance();
        final engine = TestEngine();
        await tester.pumpWidget(
          ProviderScope(
            overrides: [preferences.overrideWithValue(prefs)],
            child: ApexTide(engine: engine),
          ),
        );
        engine.publish({'type': 'ready'});
        expect(engine.sent.last['type'], 'studio');
        // A late response from a cold GPU must recover the UI after timeout.
        await tester.pump(const Duration(seconds: 65));
        expect(find.text('GRAPHICS UNAVAILABLE'), findsOneWidget);
        engine.publish({'type': 'studioReady'});
        await tester.pumpAndSettle();
        Future<void> tap(String label) async {
          await tester.tap(find.text(label).first);
          if (label == 'START RACE' || label == 'RESTART') {
            await tester.pump();
            return;
          }
          await tester.pumpAndSettle();
        }

        await tap('GARAGE');
        await tester.tap(find.bySemanticsLabel('Next car'));
        await tester.pumpAndSettle();
        await tester.tap(find.bySemanticsLabel('Paint 4'));
        await tester.pumpAndSettle();
        await tap('UPGRADE  500 CR');
        await tap('SELECT CAR');
        await tester.tap(find.bySemanticsLabel('Settings'));
        await tester.pumpAndSettle();
        await tap('WHEEL');
        await tap('DONE');
        await tap('CAREER');
        await tap('NEON QUAY');
        await tap('START RACE');
        expect(engine.sent.last, containsPair('car', 1));
        expect(engine.sent.last, containsPair('paint', '#a361ff'));
        expect(engine.sent.last, containsPair('control', 2));
        expect(engine.sent.last, containsPair('upgrade', 1));
        expect(engine.sent.last, containsPair('type', 'race'));
        engine.publish({'type': 'started'});
        await tester.pumpAndSettle();
        engine.publish({
          'type': 'finish',
          'position': 2,
          'time': 36.14,
          'tricks': 1,
          'drift': 44.5,
          'knockdowns': 0,
        });
        await tester.pumpAndSettle();
        expect(find.text('PLACE 2 / 6'), findsOneWidget);
        expect(Profile.parse(prefs.getString(saveKey)).stars, 2);
        await tap('RESTART');
        engine.publish({'type': 'started'});
        engine.publish({'type': 'quit'});
        await tester.pumpAndSettle();
        await tap('RACE');
        await tap('TIME TRIAL');
        await tap('SOLSTICE BAY');
        await tap('START RACE');
        expect(engine.sent.last, containsPair('mode', 1));
        expect(engine.sent.last, containsPair('track', 2));
        engine.publish({'type': 'started'});
        engine.publish({'type': 'quit'});
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      },
    );
  }
}
