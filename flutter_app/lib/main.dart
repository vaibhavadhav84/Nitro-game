import 'dart:async';
import 'dart:io';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'services/profile.dart';
import 'game_bridge/engine.dart';
import 'core/ui.dart';
import 'features/home/home.dart';
import 'features/garage/garage.dart';
import 'features/race/select.dart';
import 'features/career/career.dart';
import 'features/settings/settings.dart';
import 'features/results/results.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setPreferredOrientations([
    DeviceOrientation.landscapeLeft,
    DeviceOrientation.landscapeRight,
  ]);
  await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
  final storage = await SharedPreferences.getInstance();
  if (Platform.isIOS &&
      Platform.environment.containsKey('SIMULATOR_DEVICE_NAME') &&
      !storage.containsKey(saveKey)) {
    await storage.setString(saveKey, '{"low":true}');
  }
  runApp(
    ProviderScope(
      overrides: [preferences.overrideWithValue(storage)],
      child: const ApexTide(),
    ),
  );
}

class ApexTide extends StatelessWidget {
  const ApexTide({super.key, this.engine});
  final RaceEngine? engine;
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Nitro Crest: Car Racing 3D',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      brightness: Brightness.dark,
      fontFamily: 'Barlow',
      scaffoldBackgroundColor: ink,
      colorSchemeSeed: lime,
    ),
    home: Shell(engine: engine),
  );
}

class Shell extends ConsumerStatefulWidget {
  const Shell({super.key, this.engine});
  final RaceEngine? engine;
  @override
  ConsumerState<Shell> createState() => _ShellState();
}

class _ShellState extends ConsumerState<Shell> with WidgetsBindingObserver {
  late RaceEngine engine;
  PageId page = PageId.home;
  int preview = 0;
  int? event;
  bool ready = false, saveFailed = false;
  String? error;
  Outcome? result;
  Timer? timeout;
  Profile get profile => ref.read(profileProvider);
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    boot();
  }

  void boot() {
    engine = widget.engine ?? LocalEngine();
    ready = false;
    error = null;
    page = PageId.home;
    waitForEngine();
    engine.load(onEvent).catchError((Object e) => failed(e.toString()));
  }

  void waitForEngine() {
    timeout?.cancel();
    timeout = Timer(
      Duration(seconds: Platform.isIOS ? 60 : 35),
      () => failed(
        'Could not start 3D rendering. Check WebGL 2 support on this device.',
      ),
    );
  }

  void failed(String message) {
    timeout?.cancel();
    if (mounted) setState(() => error = message);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (page == PageId.race && state != AppLifecycleState.resumed) {
      send({'type': 'pause'});
    }
  }

  @override
  void didHaveMemoryPressure() {
    if (ready) send({'type': 'quality', 'low': true});
  }

  @override
  void dispose() {
    timeout?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    engine.dispose();
    super.dispose();
  }

  void send(Event e) {
    engine.send(e).catchError((Object e) => failed(e.toString()));
  }

  void studio() {
    final garage = page == PageId.garage;
    send({
      ...profile.options(preview: garage ? preview : null),
      'type': 'studio',
      'garage': garage,
      'anchor': garage ? 0.685 : 0.64,
    });
  }

  void onEvent(Event data) {
    if (!mounted) return;
    switch (data['type']) {
      case 'ready':
        waitForEngine();
        studio();
      case 'studioReady':
        timeout?.cancel();
        if (!ready || error != null) {
          setState(() {
            ready = true;
            error = null;
          });
        }
      case 'started':
        timeout?.cancel();
        setState(() {
          error = null;
          page = PageId.race;
        });
      case 'finish':
        if (page != PageId.race) return;
        final outcome = profile.settle(data, event);
        result = outcome;
        save(outcome.profile);
        go(PageId.results);
      case 'quit':
        go(PageId.home);
      case 'error':
        failed(data['message'].toString());
    }
  }

  void save(Profile next) {
    final refresh =
        page == PageId.garage || next.values['low'] != profile.values['low'];
    ref
        .read(profileProvider.notifier)
        .store(next)
        .then((ok) {
          if (mounted && saveFailed == ok) setState(() => saveFailed = !ok);
        })
        .catchError((Object _) {
          if (mounted) setState(() => saveFailed = true);
        });
    if (refresh) studio();
  }

  void go(PageId next) {
    if (next == PageId.garage) preview = profile.car;
    if (next == PageId.home) event = null;
    setState(() => page = next);
    if ([PageId.home, PageId.garage, PageId.results].contains(page)) studio();
  }

  void back() {
    if (page == PageId.race) {
      send({'type': 'pause'});
      return;
    }
    if (page != PageId.loading) {
      go(page == PageId.select && event != null ? PageId.career : PageId.home);
    }
  }

  void start() {
    setState(() => page = PageId.loading);
    waitForEngine();
    send({...profile.options(), 'type': 'race'});
  }

  Widget menu(Profile p) => switch (page) {
    PageId.home => Home(p, go),
    PageId.garage => Garage(
      p,
      preview,
      (i) {
        setState(() => preview = i);
        studio();
      },
      save,
      back,
      (angle) => send({'type': 'rotate', 'angle': angle}),
    ),
    PageId.career => Career(p, back, (i) {
      event = i;
      save(p.patch({'track': events[i].$1, 'mode': events[i].$2}));
      go(PageId.select);
    }),
    PageId.settings => Preferences(p, save, back),
    PageId.select => SelectRace(p, event, save, back, start),
    PageId.results => Results(result!, back, start),
    _ => const SizedBox.shrink(),
  };
  @override
  Widget build(BuildContext context) {
    final p = ref.watch(profileProvider);
    final loading = !ready || page == PageId.loading;
    return PopScope(
      canPop: page == PageId.home,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) back();
      },
      child: Scaffold(
        body: Stack(
          fit: StackFit.expand,
          children: [
            IgnorePointer(
              ignoring: page != PageId.race,
              child: engine.viewport(),
            ),
            if (loading || error != null)
              ColoredBox(
                color: ink,
                child: Center(
                  child: FittedBox(
                    child: Padding(
                      padding: const EdgeInsets.all(18),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (error == null) ...[
                            if (page == PageId.loading)
                              heading(routes[p.track], 65)
                            else
                              const Logo(),
                            const SizedBox(height: 26),
                            const SizedBox(
                              width: 215,
                              child: LinearProgressIndicator(
                                color: lime,
                                backgroundColor: line,
                              ),
                            ),
                            gap,
                            tag(
                              page == PageId.loading
                                  ? modes[p.mode]
                                  : 'Preparing garage',
                            ),
                          ] else ...[
                            heading('Graphics unavailable', 36),
                            gap,
                            SizedBox(
                              width: 420,
                              child: Text(
                                error!,
                                style: body(16),
                                maxLines: 5,
                                textAlign: TextAlign.center,
                              ),
                            ),
                            gap,
                            action(
                              'Retry',
                              () {
                                engine.dispose();
                                setState(boot);
                              },
                              width: 160,
                              primary: true,
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            if (!loading && error == null && page != PageId.race)
              Stage(
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 210),
                  transitionBuilder: (child, animation) => FadeTransition(
                    opacity: animation,
                    child: SlideTransition(
                      position: Tween(
                        begin: const Offset(.025, 0),
                        end: Offset.zero,
                      ).animate(animation),
                      child: child,
                    ),
                  ),
                  child: KeyedSubtree(key: ValueKey(page), child: menu(p)),
                ),
                dim: [
                  PageId.career,
                  PageId.settings,
                  PageId.select,
                ].contains(page),
              ),
            if (saveFailed)
              Align(
                alignment: Alignment.topCenter,
                child: ColoredBox(
                  color: Colors.red,
                  child: tag('Unable to save progress', color: Colors.white),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
