(() => {
  "use strict";

  const saved = window.groundingData;
  const panel = byId("grounding");
  const clips = byId("ground-clip");
  const video = byId("ground-video");
  const plot = byId("ground-plot");
  const phases = byId("ground-phases");
  const colors = ["#8ae1db", "#ffcf86", "#c6a9ff", "#ff9ca9", "#a4dc8a", "#85b9ff"];
  const params = new URLSearchParams(location.search);
  let cursor;
  let position;
  let pendingSeek;

  for (const clip of Object.keys(data.clips)) clips.add(new Option(clip, clip));

  function svgElement(parent, tag, attributes, content) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (content !== undefined) node.textContent = content;
    parent.append(node);
    return node;
  }

  function seek(seconds) {
    if (Number.isFinite(video.duration)) {
      video.currentTime = Math.min(seconds, video.duration);
    } else {
      pendingSeek = seconds;
    }
  }

  function updateCursor() {
    if (!cursor) return;
    const x = position(video.currentTime);
    cursor.setAttribute("x1", x);
    cursor.setAttribute("x2", x);
  }

  function seekButton(label, seconds) {
    const button = element("button", label, "time-button");
    button.type = "button";
    button.addEventListener("click", () => seek(seconds));
    return button;
  }

  function renderGrounding() {
    if (!panel.open) return;
    const id = query.value;
    const clip = clips.value;
    const [times, traces] = saved.clips[clip];
    const actions = saved.steps[id];
    const windows = saved.windows[id][clip];
    const label = data.labels[id][clip];
    byId("ground-label").className = `badge ${label}`;
    byId("ground-label").textContent = badgeNames[label];
    byId("ground-link").href = `?q=${id}&clip=${clip}#grounding`;
    video.setAttribute("aria-label", `${clip}, ${badgeNames[label]}`);
    if (video.getAttribute("src") !== data.clips[clip]) {
      pendingSeek = undefined;
      video.src = data.clips[clip];
    }

    const width = Math.max(260, plot.clientWidth);
    const left = 43, right = width - 15, top = 14, bottom = 144, laneHeight = 19;
    const height = bottom + 53 + actions.length * laneHeight;
    const duration = Math.max(times.at(-1), windows.at(-1)[1], video.duration || 0);
    position = time => left + (right - left) * Math.min(time, duration) / duration;
    const y = score => bottom - (bottom - top) * score;
    plot.replaceChildren();
    phases.replaceChildren();
    const svg = svgElement(plot, "svg", {
      viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": `VideoJev scores and DP windows for ${id.toUpperCase()}, ${clip}`,
    });
    for (const value of [0, 0.25, 0.5, 0.75, 1]) {
      svgElement(svg, "line", {x1: left, x2: right, y1: y(value), y2: y(value), class: "grid-line"});
      svgElement(svg, "text", {x: left - 8, y: y(value) + 4, "text-anchor": "end"}, value);
    }
    const tick = width < 390 ? 4 : 2;
    for (let time = 0; time <= duration; time += tick) {
      const x = position(time);
      svgElement(svg, "line", {x1: x, x2: x, y1: top, y2: height - 8, class: "grid-line"});
      svgElement(svg, "text", {x, y: bottom + 17, "text-anchor": "middle"}, `${time}s`);
    }
    svgElement(svg, "text", {x: left, y: bottom + 38}, "DP windows");

    actions.forEach((action, i) => {
      const color = colors[i % colors.length];
      const [peakIndex, scores] = traces[action];
      const peakTime = times[peakIndex];
      const [start, end] = windows[i];
      const points = times.map((time, index) => `${position(time).toFixed(1)},${y(scores[index]).toFixed(1)}`);
      svgElement(svg, "polyline", {points: points.join(" "), fill: "none", stroke: color, "stroke-width": 2});
      const dot = svgElement(svg, "circle", {cx: position(peakTime), cy: y(scores[peakIndex]), r: 4, fill: color, stroke: "#101a27"});
      svgElement(dot, "title", {}, `${saved.actions[action]} Peak ${scores[peakIndex].toFixed(2)} at ${peakTime.toFixed(2)} s.`);
      const lane = bottom + 46 + i * laneHeight;
      svgElement(svg, "text", {x: left - 8, y: lane + 10, "text-anchor": "end", style: `fill:${color}`}, i + 1);
      svgElement(svg, "rect", {x: position(start), y: lane, width: position(end) - position(start), height: 12, rx: 3, fill: color});

      const row = element("li");
      row.style.setProperty("--phase-color", color);
      row.append(element("span", saved.actions[action], "phase-text"));
      const timesRow = element("div", undefined, "phase-times");
      timesRow.append(seekButton(`Peak ${peakTime.toFixed(2)} s · ${scores[peakIndex].toFixed(2)}`, peakTime),
        seekButton(`DP ${start}–${end} s`, start));
      row.append(timesRow);
      phases.append(row);
    });

    cursor = svgElement(svg, "line", {y1: top, y2: height - 8, class: "playhead", "pointer-events": "none"});
    updateCursor();
    svg.addEventListener("click", event => {
      const {left: plotLeft, width: plotWidth} = svg.getBoundingClientRect();
      const fraction = ((event.clientX - plotLeft) / plotWidth * width - left) / (right - left);
      seek(Math.max(0, Math.min(fraction, 1)) * duration);
    });
  }

  function openClip(clip) {
    clips.value = clip;
    panel.open = true;
    renderGrounding();
  }

  query.addEventListener("change", () => {
    clips.value = data.system[query.value][0] ?? clips.options[0].value;
    renderGrounding();
  });
  clips.addEventListener("change", renderGrounding);
  panel.addEventListener("toggle", renderGrounding);
  window.addEventListener("inspect-clip", event => {
    openClip(event.detail);
    panel.querySelector("summary").focus({preventScroll: true});
    panel.scrollIntoView({block: "start"});
  });
  video.addEventListener("timeupdate", updateCursor);
  video.addEventListener("loadedmetadata", () => {
    if (pendingSeek !== undefined) seek(pendingSeek);
    pendingSeek = undefined;
    renderGrounding();
  });
  video.addEventListener("play", () => {
    for (const other of document.querySelectorAll("video")) {
      if (other !== video && !other.paused) other.pause();
    }
  });
  panel.addEventListener("toggle", () => { if (!panel.open) video.pause(); });
  let lastWidth;
  new ResizeObserver(() => {
    if (plot.clientWidth === lastWidth) return;
    lastWidth = plot.clientWidth;
    renderGrounding();
  }).observe(plot);

  clips.value = data.system[query.value][0] ?? clips.options[0].value;
  const initialClip = params.get("clip");
  if (Object.hasOwn(data.clips, initialClip)) openClip(initialClip);
})();
