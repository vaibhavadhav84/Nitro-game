import 'package:material_ui/material_ui.dart';
import '../../core/ui.dart';
import '../../services/profile.dart';

class Home extends StatelessWidget {
  const Home(this.p, this.go, {super.key});
  final Profile p;
  final ValueChanged<PageId> go;
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Row(
        children: [
          const Icon(Icons.sports_motorsports_rounded, color: lime, size: 29),
          gap,
          tag(
            'Driver  /  ${p.values['races']} ${p.values['races'] == 1 ? 'race' : 'races'}',
            color: Colors.white,
          ),
          const Spacer(),
          wallet(p),
          gap,
          gap,
          action(
            '',
            () => go(PageId.settings),
            icon: Icons.settings_outlined,
            width: 47,
            hint: 'Settings',
          ),
        ],
      ),
      const Spacer(),
      const Logo(),
      const SizedBox(height: 18),
      Row(
        children: [
          Container(width: 29, height: 3, color: lime),
          gap,
          tag(names[p.car], color: Colors.white, size: 15),
        ],
      ),
      const Spacer(),
      Row(
        children: [
          action(
            'Garage',
            () => go(PageId.garage),
            icon: Icons.directions_car_filled_rounded,
            width: 156,
            height: 59,
          ),
          gap,
          action(
            'Career',
            () => go(PageId.career),
            icon: Icons.emoji_events_rounded,
            width: 152,
            height: 59,
          ),
          const Spacer(),
          action(
            'Race',
            () => go(PageId.select),
            primary: true,
            width: 211,
            height: 67,
          ),
        ],
      ),
    ],
  );
}

class Logo extends StatelessWidget {
  const Logo({super.key});
  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        'APEX',
        style: display(107).copyWith(height: .78, letterSpacing: -3),
      ),
      Padding(
        padding: const EdgeInsets.only(left: 24),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(
              'TIDE',
              style: display(
                107,
                lime,
              ).copyWith(height: .81, letterSpacing: -3),
            ),
            Padding(
              padding: const EdgeInsets.only(left: 14, bottom: 2),
              child: Transform(
                transform: Matrix4.skewX(-.24),
                child: Row(
                  children: [
                    for (final a in [255, 160, 80])
                      Container(
                        color: lime.withAlpha(a),
                        margin: const EdgeInsets.only(left: 5),
                        width: 9,
                        height: 45,
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    ],
  );
}
