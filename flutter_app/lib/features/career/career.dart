import 'package:material_ui/material_ui.dart';
import '../../services/profile.dart';
import '../../core/ui.dart';

class Career extends StatelessWidget {
  const Career(this.p, this.back, this.select, {super.key});
  final Profile p;
  final VoidCallback back;
  final ValueChanged<int> select;
  @override
  Widget build(BuildContext context) => pageFrame(
    topBar(p, 'Career', back),
    Column(
      children: [
        for (int row = 0; row < 2; row++)
          Expanded(
            child: Row(
              children: [
                for (int id = row * 3; id < row * 3 + 3; id++)
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.all(5),
                      child: Semantics(
                        button: true,
                        child: GestureDetector(
                          onTap: p.eventOpen(id) ? () => select(id) : null,
                          child: panel(
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Row(
                                  children: [
                                    tag(
                                      '0${id + 1}   /   ${modes[events[id].$2]}',
                                      color: ice,
                                    ),
                                    const Spacer(),
                                    Icon(
                                      p.eventOpen(id)
                                          ? Icons.flag_rounded
                                          : Icons.lock_outline,
                                      size: 20,
                                    ),
                                  ],
                                ),
                                heading(
                                  routes[events[id].$1],
                                  30,
                                  color: p.eventOpen(id) ? Colors.white : muted,
                                ),
                                stars(p.rating(id)),
                              ],
                            ),
                            active: p.eventOpen(id) && p.rating(id) == 0,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
      ],
    ),
    SizedBox(
      height: 38,
      child: Row(
        children: [
          tag('Finish an event to open the next', color: Colors.white),
          const Spacer(),
          tag('Arclight R unlocks at 5 ★', color: lime),
        ],
      ),
    ),
  );
}
