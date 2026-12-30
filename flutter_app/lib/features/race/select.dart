import 'package:material_ui/material_ui.dart';
import '../../services/profile.dart';
import '../../core/ui.dart';
import 'paths.dart';

const accents = [Color(0xffff83b0), Color(0xffffb762), Color(0xff54e4e7)];
const distance = ['2.44', '2.83', '3.15'];

class SelectRace extends StatelessWidget {
  const SelectRace(
    this.p,
    this.event,
    this.save,
    this.back,
    this.start, {
    super.key,
  });
  final Profile p;
  final int? event;
  final ValueChanged<Profile> save;
  final VoidCallback back, start;
  @override
  Widget build(BuildContext context) {
    final desc = [
      'Beat five rivals to the line.',
      'Beat ${targets[p.track]} seconds.',
      'Boost into rivals to score.',
      'One lap with no traffic.',
    ];
    return pageFrame(
      topBar(
        p,
        event == null ? 'Race setup' : 'Career   /   0${event! + 1}',
        back,
      ),
      Column(
        children: [
          if (event == null)
            Row(
              children: [
                for (int i = 0; i < modes.length; i++)
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 4),
                      child: action(
                        modes[i],
                        () => save(p.patch({'mode': i})),
                        selected: p.mode == i,
                        height: 44,
                      ),
                    ),
                  ),
              ],
            )
          else
            Row(
              children: [
                heading(modes[p.mode], 27, color: lime),
                gap,
                stars(p.rating(event!)),
              ],
            ),
          gap,
          Expanded(
            child: Row(
              children: [
                for (int i = 0; i < 3; i++)
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 4),
                      child: Opacity(
                        opacity: event != null && p.track != i ? 0.36 : 1.0,
                        child: GestureDetector(
                          onTap: event != null
                              ? null
                              : () => save(p.patch({'track': i})),
                          child: panel(
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Row(
                                  children: [
                                    tag(
                                      '0${i + 1}   /   ${distance[i]} KM',
                                      color: accents[i],
                                    ),
                                    const Spacer(),
                                    Icon(
                                      p.track == i
                                          ? Icons.check_circle
                                          : Icons.radio_button_unchecked,
                                      color: p.track == i ? lime : line,
                                      size: 20,
                                    ),
                                  ],
                                ),
                                Expanded(
                                  child: CustomPaint(painter: CoursePath(i)),
                                ),
                                heading(routes[i], 28),
                                const SizedBox(height: 4),
                                tag(
                                  p.best(i) == null
                                      ? 'No trial time'
                                      : 'Best  ${lapTime(p.best(i)!)}',
                                  size: 11,
                                ),
                              ],
                            ),
                            active: p.track == i,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          gap,
          Row(
            children: [
              Text(desc[p.mode], style: body(16)),
              const Spacer(),
              tag(
                ['Easy', 'Medium', 'Hard'][p.values['difficulty']],
                color: ice,
              ),
            ],
          ),
        ],
      ),
      Row(
        children: [
          const Icon(Icons.directions_car_filled_rounded, color: muted),
          gap,
          heading(names[p.car], 26),
          const Spacer(),
          action('Start race', start, primary: true, width: 225, height: 58),
        ],
      ),
    );
  }
}

class CoursePath extends CustomPainter {
  const CoursePath(this.index);
  final int index;
  @override
  void paint(Canvas canvas, Size size) {
    final data = outlines[index];
    final path = Path()..moveTo(data[0].toDouble(), data[1].toDouble());
    for (int i = 2; i < data.length; i += 2) {
      path.lineTo(data[i].toDouble(), data[i + 1].toDouble());
    }
    path.close();
    final rect = path.getBounds();
    canvas.translate(size.width * .5, size.height * .5);
    canvas.scale(
      size.width * .66 / rect.width,
      size.height * .79 / rect.height,
    );
    canvas.translate(-rect.center.dx, -rect.center.dy);
    for (final (color, width) in [
      (accents[index].withAlpha(45), 70.0),
      (accents[index], 25.0),
    ]) {
      canvas.drawPath(
        path,
        Paint()
          ..color = color
          ..strokeJoin = StrokeJoin.round
          ..style = PaintingStyle.stroke
          ..strokeWidth = width,
      );
    }
    canvas.drawCircle(
      Offset(data[0].toDouble(), data[1].toDouble()),
      39,
      Paint()..color = Colors.white,
    );
  }

  @override
  bool shouldRepaint(CoursePath oldDelegate) => oldDelegate.index != index;
}
