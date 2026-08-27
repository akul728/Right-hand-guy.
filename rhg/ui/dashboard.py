"""Real-time dashboard.

A grid of metric cards on top, a couple of line charts below. The charts
use pyqtgraph; we keep gridlines and borders restrained so the focus is
on the data.
"""
from __future__ import annotations

from collections import deque
from typing import Deque

import pyqtgraph as pg
from PyQt6.QtCore import Qt
from PyQt6.QtWidgets import (
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QSizePolicy,
    QVBoxLayout,
    QWidget,
)

from rhg.config import DASHBOARD_HISTORY
from rhg.ui.widgets import Card, fmt_bytes, fmt_rate, make_metric
from rhg.workers.metrics import MetricsWorker, Sample


# Subtle, restrained plot styling. The accent is the only saturated colour.
pg.setConfigOption("background", "w")
pg.setConfigOption("foreground", "#3a424c")
pg.setConfigOptions(antialias=True)


def _series_style(pen, width: int = 1):
    return {
        "pen": pen,
        "antialias": True,
        "fillLevel": None,
        "connect": "auto",
        "width": width,
    }


class _ChartLine:
    def __init__(self, plot: pg.PlotWidget, color: str, fill: bool) -> None:
        self.plot = plot
        self.color = color
        self._curve = plot.plot([], [], pen=pg.mkPen(color=color, width=1.5))
        if fill:
            self._fill = pg.FillBetweenItem(
                self._curve,
                pg.InfiniteLine(pos=0, angle=0, pen=pg.mkPen(None)),
                brush=pg.mkBrush(color=color, alpha=24),
            )
            plot.addItem(self._fill)
        self._x: Deque[float] = deque(maxlen=DASHBOARD_HISTORY)
        self._y: Deque[float] = deque(maxlen=DASHBOARD_HISTORY)

    def push(self, t: float, y: float) -> None:
        self._x.append(t)
        self._y.append(y)
        if not self._x:
            return
        x0 = self._x[0]
        xs = [v - x0 for v in self._x]
        self._curve.setData(xs, list(self._y))


class DashboardView(QWidget):
    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        root = QVBoxLayout(self)
        root.setContentsMargins(20, 16, 20, 16)
        root.setSpacing(14)

        title = QLabel("Dashboard")
        title.setProperty("role", "h1")
        root.addWidget(title)

        # Top row: 4 metric cards
        grid = QGridLayout()
        grid.setHorizontalSpacing(10)
        grid.setVerticalSpacing(10)
        root.addLayout(grid)

        self.cpu_val, cpu_lab = make_metric("CPU")
        self.mem_val, mem_lab = make_metric("Memory")
        self.net_in_val, nin_lab = make_metric("Net in")
        self.net_out_val, nout_lab = make_metric("Net out")
        self.vault_val, vlab = make_metric("Vault size")

        for w in (cpu_lab, mem_lab, nin_lab, nout_lab, vlab):
            w.setSizePolicy(QSizePolicy.Policy.Preferred, QSizePolicy.Policy.Fixed)

        for col, (val, lab) in enumerate(
            (
                (self.cpu_val, cpu_lab),
                (self.mem_val, mem_lab),
                (self.net_in_val, nin_lab),
                (self.net_out_val, nout_lab),
                (self.vault_val, vlab),
            )
        ):
            card = Card(padding=14)
            card.addWidget(lab)
            card.addWidget(val)
            grid.addWidget(card, 0, col)
        # Stretch columns equally
        for c in range(5):
            grid.setColumnStretch(c, 1)

        # Chart row
        charts_row = QHBoxLayout()
        charts_row.setSpacing(10)
        root.addLayout(charts_row, 1)

        sys_card = Card(padding=12)
        sys_title = QLabel("CPU & memory")
        sys_title.setProperty("role", "h2")
        sys_card.addWidget(sys_title)
        sys_plot = pg.PlotWidget()
        sys_plot.showGrid(x=False, y=True, alpha=0.18)
        sys_plot.getPlotItem().getAxis("left").setPen(pg.mkPen("#c9cfd6"))
        sys_plot.getPlotItem().getAxis("bottom").setPen(pg.mkPen("#c9cfd6"))
        sys_plot.getPlotItem().setMenuEnabled(False)
        sys_plot.getPlotItem().hideButtons()
        sys_plot.setMouseEnabled(x=False, y=False)
        sys_plot.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Expanding)
        sys_card.addWidget(sys_plot)
        self.cpu_line = _ChartLine(sys_plot, "#1f6f7a", fill=True)
        self.mem_line = _ChartLine(sys_plot, "#a44545", fill=True)
        legend = pg.LegendItem(offset=(10, 10))
        legend.setParentItem(sys_plot.getPlotItem())
        legend.addItem(self.cpu_line._curve, "CPU %")
        legend.addItem(self.mem_line._curve, "Memory %")
        self._sys_legend = legend
        charts_row.addWidget(sys_card, 1)

        net_card = Card(padding=12)
        net_title = QLabel("Network throughput")
        net_title.setProperty("role", "h2")
        net_card.addWidget(net_title)
        net_plot = pg.PlotWidget()
        net_plot.showGrid(x=False, y=True, alpha=0.18)
        net_plot.getPlotItem().getAxis("left").setPen(pg.mkPen("#c9cfd6"))
        net_plot.getPlotItem().getAxis("bottom").setPen(pg.mkPen("#c9cfd6"))
        net_plot.getPlotItem().setMenuEnabled(False)
        net_plot.getPlotItem().hideButtons()
        net_plot.setMouseEnabled(x=False, y=False)
        net_plot.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Expanding)
        net_card.addWidget(net_plot)
        self.net_in_line = _ChartLine(net_plot, "#2f7a52", fill=True)
        self.net_out_line = _ChartLine(net_plot, "#8a6a1f", fill=False)
        legend2 = pg.LegendItem(offset=(10, 10))
        legend2.setParentItem(net_plot.getPlotItem())
        legend2.addItem(self.net_in_line._curve, "in")
        legend2.addItem(self.net_out_line._curve, "out")
        self._net_legend = legend2
        charts_row.addWidget(net_card, 1)

        # Bottom status row
        self.status = QLabel("Live metrics active.")
        self.status.setProperty("role", "muted")
        root.addWidget(self.status)

        # Worker
        self.worker = MetricsWorker(self)
        self.worker.sample.connect(self._on_sample)

    def start(self) -> None:
        self.worker.start()
        self.status.setText("Live metrics active.")

    def stop(self) -> None:
        self.worker.stop()

    def _on_sample(self, s: Sample) -> None:
        self.cpu_val.setText(f"{s.cpu:0.1f}%")
        self.mem_val.setText(f"{s.mem:0.1f}%")
        self.net_in_val.setText(fmt_rate(s.net_in))
        self.net_out_val.setText(fmt_rate(s.net_out))
        self.vault_val.setText(fmt_bytes(s.vault_bytes))
        self.cpu_line.push(s.t, s.cpu)
        self.mem_line.push(s.t, s.mem)
        self.net_in_line.push(s.t, s.net_in / 1024.0)  # show KiB/s
        self.net_out_line.push(s.t, s.net_out / 1024.0)
