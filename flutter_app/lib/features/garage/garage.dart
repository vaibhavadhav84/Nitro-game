import 'package:material_ui/material_ui.dart';
import '../../services/profile.dart';
import '../../core/ui.dart';

class Garage extends StatelessWidget {
  const Garage(
    this.p,
    this.id,
    this.browse,
    this.save,
    this.back,
    this.rotate, {
    super.key,
  });
  final Profile p;
  final int id;
  final ValueChanged<int> browse;
  final ValueChanged<Profile> save;
  final VoidCallback back;
  final ValueChanged<double> rotate;
  Widget stat(String name, int value, int max) => Row(
    children: [
      SizedBox(width: 82, child: tag(name, size: 11)),
      Expanded(
        child: LinearProgressIndicator(
          value: value / max,
          minHeight: 4,
          backgroundColor: Colors.white24,
          color: ice,
        ),
      ),
      SizedBox(
        width: 42,
        child: Text('$value', textAlign: TextAlign.right, style: body(16)),
      ),
    ],
  );
  @override
  Widget build(BuildContext context) {
    final spec = cars[id], level = p.level(id), open = p.unlocked(id);
    return pageFrame(
      topBar(p, 'Garage', back),
      Row(
        children: [
          SizedBox(
            width: 275,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: [
                Row(
                  children: [
                    tag('0${id + 1}   /   03', color: lime),
                    const Spacer(),
                    tag('Level $level / 5'),
                  ],
                ),
                heading(names[id], 43),
                stat('km/h', (spec.speed * (1 + .02 * level)).round(), 390),
                stat('Accel', (spec.accel * (1 + .05 * level)).round(), 24),
                stat('Handling', spec.handling, 100),
                stat('Nitro', spec.nitro, 125),
                stat('Braking', spec.brake, 36),
                const SizedBox(height: 5),
                tag('Body paint'),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    for (int j = 0; j < paints.length; j++)
                      Semantics(
                        label: 'Paint ${j + 1}',
                        button: true,
                        child: GestureDetector(
                          onTap: () => save(p.patch({'paint$id': j})),
                          child: Container(
                            width: 35,
                            height: 35,
                            padding: const EdgeInsets.all(3),
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              border: Border.all(
                                color: p.paint(id) == j
                                    ? Colors.white
                                    : Colors.transparent,
                                width: 2,
                              ),
                            ),
                            child: DecoratedBox(
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: Color(
                                  int.parse(paints[j].substring(1), radix: 16) |
                                      0xff000000,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
          Expanded(
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onHorizontalDragUpdate: (d) => rotate(d.delta.dx * .016),
              child: Align(
                alignment: Alignment.bottomCenter,
                child: tag('Swipe to rotate', color: Colors.white),
              ),
            ),
          ),
        ],
      ),
      Row(
        children: [
          action(
            level == 5 ? 'Max level' : 'Upgrade  ${p.price(id)} CR',
            !open || level == 5 || p.credits < p.price(id)
                ? null
                : () => save(p.upgrade(id)),
            icon: Icons.upgrade_rounded,
            width: 228,
            height: 53,
          ),
          const Spacer(),
          action(
            '',
            () => browse((id + 2) % 3),
            icon: Icons.chevron_left,
            width: 54,
            height: 53,
            hint: 'Previous car',
          ),
          gap,
          action(
            '',
            () => browse((id + 1) % 3),
            icon: Icons.chevron_right,
            width: 54,
            height: 53,
            hint: 'Next car',
          ),
          gap,
          action(
            open
                ? (id == p.car ? 'Drive this car' : 'Select car')
                : '${unlocks[id]} career stars',
            open
                ? () {
                    save(p.patch({'car': id}));
                    back();
                  }
                : null,
            icon: open ? Icons.check_circle_outline : Icons.lock_outline,
            primary: open,
            width: 213,
            height: 53,
          ),
        ],
      ),
    );
  }
}
