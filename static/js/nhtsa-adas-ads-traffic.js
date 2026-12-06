const _1 = (md) => {
    return (
        md`# 209 Final Project`
    )
};

const _7 = function chart(d3, traffic, incidents, invalidation) {
        // ============================================================
        // 1. CONFIGURATION
        // ============================================================

        const width = 900;
        const headerHeight = 155;

        const colors = {
            ads: "#6aa6ff",
            adas: "#fb923c",
            traffic: "#aab3bd",
            grid: "#344256",
            header: "#161f2b",
            border: "#475569",
            primaryText: "#e3ebf6",
            secondaryText: "#b3bdc9",
            disabled: "#8793a1",
            disabledBackground: "#232c38",
            divider: "#344256",
            warningBackground: "#3a2f18",
            warningBorder: "#b7791f",
            warningText: "#f2ca80",
            warningIcon: "#e2b25a"
        };

        const strokeWidths = {
            incidents: 3,
            aggregate: 4.5,
            traffic: 1.8
        };

        const transitionDuration = 650;
        const transitionEase = d3.easeCubicInOut;

        const tooltipConfig = {
            width: 290,
            padding: 14,
            headerHeight: 64,
            rowHeight: 38,
            offset: 15,
            topOffset: 12,
            markerRadius: 5,
            markerStrokeWidth: 2.5,
            guideColor: "#94a3b8",
            guideDashArray: "4 4",
            background: "#161f2b",
            border: colors.border,
            shadowOpacity: 0.08
        };

        // ============================================================
        // 2. FILTER CONFIGURATION
        // ============================================================

        const availableDates = [
            ...new Set(
                traffic.map(d => `${d.year} Q${Math.ceil(d.month / 3)}`)
            )
        ].sort();

        const availableRegions = [
            "All",
            ...new Set(
                traffic
                    .map(d => d.region)
                    .filter(d => d != null && d !== "" && d !== "All")
            )
        ].sort((a, b) =>
            a === "All" ? -1 : b === "All" ? 1 : a.localeCompare(b)
        );

        const availableTechnologies = ["All", "ADS", "ADAS"];

        const availableManufacturers = [
            "All",
            ...d3.rollups(
                incidents,
                rows => d3.sum(rows, d => d.incident_report_count),
                d => d.manufacturer
            )
                .filter(([name]) =>
                    name != null && name !== "" && name !== "All"
                )
                .sort((a, b) => b[1] - a[1])
                .slice(0, 4)
                .map(([name]) => name)
        ];

        const initialFilters = {
            startDate: availableDates[0],
            endDate: availableDates.at(-1),
            region: "All",
            technologies: new Set(["All"]),
            manufacturer: "All"
        };

        // ============================================================
        // 3. SHARED STATE AND FILTER HEADER
        // ============================================================

        const cloneFilters = filters => ({
            ...filters,
            technologies: new Set(filters.technologies)
        });

        const states = [
            cloneFilters(initialFilters),
            null
        ];

        let active = 0;
        let compare = false;
        let highlighted = true;
        let domain = [0, 1];
        let components = [];

        let filters = states[0];
        let currentResult;

        const root = d3.create("div")
            .style("width", "100%")
            .style("max-width", "900px")
            .style("margin", "0 auto")
            .style("color", colors.primaryText)
            .style("fill", colors.primaryText)
            .style("font-family", "system-ui, sans-serif");

        const header = root.append("div")
            .style("position", "relative")
            .style("border-radius", "8px");

        const svg = header.append("svg")
            .attr("viewBox", "0 0 900 165")
            .style("display", "block")
            .style("width", "100%");

        svg.append("rect")
            .attr("x", 15)
            .attr("y", 10)
            .attr("width", width - 30)
            .attr("height", headerHeight)
            .attr("rx", 8)
            .attr("fill", colors.header)
            .attr("stroke", colors.border);

        // ============================================================
        // 6. REUSABLE CONTROL HELPERS
        // ============================================================

        function createDropdown(
            xPosition,
            label,
            options,
            initialValue,
            controlWidth = 250
        ) {
            const container = svg.append("foreignObject")
                .attr("x", xPosition)
                .attr("y", 100)
                .attr("width", controlWidth + 10)
                .attr("height", 65)
                .append("xhtml:div")
                .style("font-family", "system-ui, sans-serif")
                .style("font-size", "13px");

            container.append("xhtml:label")
                .style("display", "block")
                .style("margin-bottom", "6px")
                .style("font-weight", "600")
                .text(label);

            const select = container.append("xhtml:select")
                .attr("aria-label", label)
                .style("width", `${controlWidth}px`)
                .style("height", "34px")
                .style("padding", "7px")
                .style("border", `1px solid ${colors.border}`)
                .style("border-radius", "5px")
                .style("background", colors.header)
                .style("color", colors.primaryText)
                .style("box-sizing", "border-box")
                .style("font-family", "system-ui, sans-serif")
                .style("font-size", "13px");

            select.selectAll("option")
                .data(options)
                .join("option")
                .attr("value", d => d)
                .text(d => d);

            return select.property("value", initialValue);
        }

        function getSeriesStrokes(id) {
            if (id === "all") {
                return [
                    {
                        color: colors.ads,
                        width: 2.25,
                        offset: -1.125,
                        side: -1
                    },
                    {
                        color: colors.adas,
                        width: 2.25,
                        offset: 1.125,
                        side: 1
                    }
                ];
            }

            return [{
                color: colors[id],
                width: id === "traffic"
                    ? strokeWidths.traffic
                    : strokeWidths.incidents,
                offset: 0
            }];
        }

        function swatch(group, id, width = 30) {
            group.selectAll("line")
                .data(getSeriesStrokes(id))
                .join("line")
                .attr("x1", 0)
                .attr("x2", width)
                .attr("y1", d => d.offset)
                .attr("y2", d => d.offset)
                .attr("stroke", d => d.color)
                .attr("stroke-width", d => d.width);
        }

        function createTechnologyControl(
            xPosition,
            controlWidth = 250
        ) {
            const container = svg.append("foreignObject")
                .attr("x", xPosition)
                .attr("y", 100)
                .attr("width", controlWidth + 10)
                .attr("height", 65)
                .append("xhtml:div")
                .style("width", `${controlWidth}px`)
                .style("font-family", "system-ui, sans-serif")
                .style("font-size", "13px");

            container.append("xhtml:label")
                .style("display", "block")
                .style("margin-bottom", "6px")
                .style("font-weight", "600")
                .text("Technology");

            const buttons = container.append("xhtml:div")
                .attr("role", "group")
                .attr("aria-label", "Technology")
                .style("display", "flex")
                .style("gap", "6px")
                .selectAll("button")
                .data(availableTechnologies)
                .join("xhtml:button")
                .attr("type", "button")
                .style("flex", "1")
                .style("height", "34px")
                .style("min-width", "0")
                .style("padding", "3px 8px")
                .style("border-radius", "5px")
                .style("box-sizing", "border-box")
                .style("font-family", "system-ui, sans-serif")
                .style("font-size", "12px")
                .style("display", "flex")
                .style("flex-direction", "column")
                .style("align-items", "center")
                .style("justify-content", "center")
                .style("gap", "3px");

            buttons.append("xhtml:span")
                .text(d => d);

            buttons.append("svg:svg")
                .attr("width", 42)
                .attr("height", 5)
                .attr("viewBox", "0 0 42 5")
                .attr("aria-hidden", "true")
                .each(function (technology) {
                    swatch(
                        d3.select(this)
                            .append("g")
                            .attr("transform", "translate(0,2.5)"),
                        technology.toLowerCase(),
                        42
                    );
                });

            return buttons;
        }

        // ============================================================
        // 7. FILTER CONTROLS
        // ============================================================

        const sliderWidth = width - 70;
        const sliderHeight = 12;

        const dateScale = d3.scaleLinear()
            .domain([0, availableDates.length])
            .range([0, sliderWidth]);

        const dateSlider = svg.append("g")
            .attr("transform", "translate(35,50)")
            .attr("font-family", "system-ui, sans-serif");

        dateSlider.append("text")
            .attr("y", -18)
            .attr("font-size", 13)
            .attr("font-weight", 600)
            .text("Date Range");

        dateSlider.append("rect")
            .attr("width", sliderWidth)
            .attr("height", sliderHeight)
            .attr("rx", 4)
            .attr("fill", colors.disabledBackground);

        dateSlider.selectAll(".quarter-tick")
            .data(d3.range(availableDates.length + 1))
            .join("line")
            .attr("class", "quarter-tick")
            .attr("x1", d => dateScale(d))
            .attr("x2", d => dateScale(d))
            .attr("y1", 15)
            .attr("y2", 20)
            .attr("stroke", colors.border);

        dateSlider.selectAll(".year-label")
            .data(
                availableDates
                    .map((date, index) => ({date, index}))
                    .filter(d => d.date.endsWith("Q1"))
            )
            .join("text")
            .attr("class", "year-label")
            .attr("x", d => dateScale(d.index))
            .attr("y", 35)
            .attr("font-size", 11)
            .attr("fill", colors.secondaryText)
            .text(d => d.date.split(" ")[0]);

        const dateBrush = d3.brushX()
            .extent([[0, 0], [sliderWidth, sliderHeight]])
            .handleSize(12);

        const dateBrushGroup = dateSlider.append("g")
            .attr("class", "date-brush")
            .call(dateBrush);

        dateBrushGroup.call(
            dateBrush.move,
            [0, sliderWidth]
        );

        dateBrushGroup.select(".selection")
            .attr("fill", colors.ads)
            .attr("fill-opacity", 0.65)
            .attr("stroke", "none");

        dateBrushGroup.selectAll(".handle")
            .attr("fill", colors.ads)
            .attr("rx", 3)
            .attr("stroke", "white");

        const technologyButtons =
            createTechnologyControl(35);

        const manufacturerSelect = createDropdown(
            325,
            "Manufacturer",
            availableManufacturers,
            filters.manufacturer
        );

        const regionSelect = createDropdown(
            615,
            "Region",
            availableRegions,
            filters.region
        );

        // ------------------------------------------------------------
        // Comparison toggle and active-chart indicator
        // ------------------------------------------------------------

        const toolbar = root.append("div")
            .style("display", "flex")
            .style("align-items", "center")
            .style("justify-content", "space-between")
            .style("padding", "8px 18px")
            .style("font-size", "12px")
            .style("color", colors.secondaryText);

        const mode = toolbar.append("label")
            .style("display", "flex")
            .style("align-items", "center")
            .style("gap", "8px")
            .style("cursor", "pointer")
            .style("font-weight", "600");

        const comparisonToggle = mode.append("input")
            .attr("type", "checkbox")
            .attr("role", "switch")
            .style("appearance", "none")
            .style("width", "30px")
            .style("height", "16px")
            .style("margin", "0")
            .style("border-radius", "10px")
            .style("cursor", "pointer");

        mode.append("span")
            .text("Comparison mode");

        const target = toolbar.append("span")
            .style("color", colors.ads)
            .style("font-weight", "600");

        const charts = root.append("div")
            .style("display", "grid")
            .style("gap", "12px")
            .style("align-items", "start");

        // ------------------------------------------------------------
        // Technology button appearance
        // ------------------------------------------------------------

        function updateTechnologyButtons(availability) {
            technologyButtons.each(function (technology) {
                const button = d3.select(this);
                const enabled = availability[technology];

                const selected =
                    filters.technologies.has(technology);

                const color = technology === "ADS"
                    ? colors.ads
                    : technology === "ADAS"
                        ? colors.adas
                        : colors.secondaryText;

                button
                    .property("disabled", !enabled)
                    .attr("aria-pressed", String(selected))
                    .style(
                        "cursor",
                        enabled ? "pointer" : "not-allowed"
                    )
                    .style(
                        "background",
                        !enabled
                            ? colors.disabledBackground
                            : selected ? "#24395a" : colors.disabledBackground
                    )
                    .style(
                        "border",
                        selected && enabled
                            ? `2px solid ${color}`
                            : `1px solid ${colors.border}`
                    )
                    .style(
                        "color",
                        enabled ? colors.primaryText : colors.disabled
                    )
                    .style(
                        "font-weight",
                        selected && enabled ? "700" : "400"
                    );

                button.select("svg")
                    .style("opacity", enabled ? 1 : 0.45)
                    .style(
                        "filter",
                        enabled ? "none" : "grayscale(1)"
                    );
            });
        }

        // ------------------------------------------------------------
        // Synchronize shared filters with the selected chart
        // ------------------------------------------------------------

        function syncControls() {
            comparisonToggle
                .style(
                    "background-color",
                    compare ? colors.ads : colors.disabled
                )
                .style(
                    "background-image",
                    "radial-gradient(circle, white 6px, transparent 6.5px)"
                )
                .style("background-size", "16px 16px")
                .style("background-repeat", "no-repeat")
                .style(
                    "background-position",
                    compare ? "right center" : "left center"
                );

            filters = states[active];
            currentResult = components[active].result();

            manufacturerSelect.property(
                "value",
                filters.manufacturer
            );

            regionSelect.property(
                "value",
                filters.region
            );

            dateBrushGroup.call(dateBrush.move, [
                dateScale(
                    availableDates.indexOf(filters.startDate)
                ),
                dateScale(
                    availableDates.indexOf(filters.endDate) + 1
                )
            ]);

            updateTechnologyButtons(currentResult.availability);

            const neutral = compare && !highlighted;

            target.text(
                compare
                    ? neutral
                        ? "Select a chart to edit filters"
                        : `Editing Chart ${active === 0 ? "A" : "B"} · Shared Y-axis`
                    : ""
            );

            header.node().inert = neutral;

            header
                .style("opacity", neutral ? 0.65 : 1)
                .attr(
                    "aria-disabled",
                    neutral ? "true" : null
                )
                .style(
                    "box-shadow",
                    compare && highlighted
                        ? "0 0 0 2px #6aa6ff, 0 0 9px #6aa6ff33"
                        : "none"
                );

            components.forEach((component, index) => {
                component.select(
                    compare &&
                    highlighted &&
                    index === active
                );
            });
        }

        // ------------------------------------------------------------
        // Chart selection and neutral viewing mode
        // ------------------------------------------------------------

        function selectChart(index) {
            if (
                !compare ||
                (index === active && highlighted)
            ) {
                return;
            }

            active = index;
            highlighted = true;

            syncControls();
        }

        function deselectChart() {
            if (!compare || !highlighted) {
                return;
            }

            highlighted = false;

            syncControls();
        }

        function handleOutsideClick(event) {
            const node = event.target;

            components.forEach(component => {
                component.dismissPopupOutside(node);
            });

            if (!compare) {
                return;
            }

            if (
                header.node().contains(node) ||
                toolbar.node().contains(node) ||
                components.some(component => component.contains(node))
            ) {
                return;
            }

            deselectChart();
        }

        function handleEscape(event) {
            if (
                event.key === "Escape" &&
                root.node().contains(document.activeElement)
            ) {
                components.forEach(component => {
                    component.closePopup();
                });

                deselectChart();
            }
        }

        document.addEventListener(
            "click",
            handleOutsideClick,
            true
        );

        document.addEventListener(
            "keydown",
            handleEscape
        );

        invalidation.then(() => {
            document.removeEventListener(
                "click",
                handleOutsideClick,
                true
            );

            document.removeEventListener(
                "keydown",
                handleEscape
            );

            components.forEach(component => {
                component.destroy();
            });
        });

        // ------------------------------------------------------------
        // Automatic shared Y-axis domain
        // ------------------------------------------------------------

        function calculateDomain(results) {
            const max = d3.max(
                results,
                result => d3.max(
                    result.series,
                    series => d3.max(
                        series.data,
                        d => d.percentage ?? 0
                    )
                )
            ) || 1;

            return d3.scaleLinear()
                .domain([0, max * 1.1])
                .nice()
                .domain();
        }

        // ------------------------------------------------------------
        // Shared chart update
        // ------------------------------------------------------------

        function updateAll() {
            const results = components.map(
                component => component.compute()
            );

            const nextDomain = calculateDomain(results);
            const changed = nextDomain[1] !== domain[1];

            domain = nextDomain;

            components.forEach((component, index) => {
                if (index === active || changed) {
                    component.update(results[index], domain);
                }
            });

            syncControls();
        }

        function rebuild() {
            components.forEach(component => {
                component.destroy();
            });

            charts.selectAll("*").remove();

            charts.style(
                "grid-template-columns",
                compare
                    ? "repeat(2,minmax(0,1fr))"
                    : "minmax(0,1fr)"
            );

            components = [
                createChart(states[0], 0)
            ];

            if (compare) {
                components.push(
                    createChart(states[1], 1)
                );
            }

            const results = components.map(
                component => component.compute()
            );

            domain = calculateDomain(results);

            components.forEach((component, index) => {
                component.update(results[index], domain);
            });

            syncControls();
        }

        comparisonToggle.on("change", function () {
            compare = this.checked;

            if (compare && !states[1]) {
                states[1] = cloneFilters(states[0]);
            }

            active = 0;
            highlighted = true;

            rebuild();
        });

        // ============================================================
        // 16. FILTER EVENT HANDLERS
        // ============================================================

        // ------------------------------------------------------------
        // 16.1 Date slider
        // ------------------------------------------------------------

        dateBrush.on("brush end", event => {
            if (
                !event.sourceEvent ||
                (compare && !highlighted)
            ) {
                return;
            }

            components.forEach(component => {
                component.hideTooltip();
            });

            const n = availableDates.length;

            if (!event.selection) {
                dateBrushGroup.call(dateBrush.move, [
                    dateScale(
                        availableDates.indexOf(filters.startDate)
                    ),
                    dateScale(
                        availableDates.indexOf(filters.endDate) + 1
                    )
                ]);

                return;
            }

            let [start, end] = event.selection.map(
                position => Math.round(dateScale.invert(position))
            );

            start = Math.max(0, Math.min(start, n - 1));
            end = Math.max(start + 1, Math.min(end, n));

            filters.startDate = availableDates[start];
            filters.endDate = availableDates[end - 1];

            if (event.type === "end") {
                dateBrushGroup.call(dateBrush.move, [
                    dateScale(start),
                    dateScale(end)
                ]);

                updateAll();
            }
        });

        // ------------------------------------------------------------
        // 16.2 Reserved
        // ------------------------------------------------------------

        // ------------------------------------------------------------
        // 16.3 Technology
        // ------------------------------------------------------------

        technologyButtons.on("click", (event, technology) => {
            if (
                (compare && !highlighted) ||
                !currentResult.availability[technology]
            ) {
                return;
            }

            if (technology === "All") {
                filters.technologies = new Set(["All"]);
            } else {
                filters.technologies.delete("All");

                if (filters.technologies.has(technology)) {
                    filters.technologies.delete(technology);
                } else {
                    filters.technologies.add(technology);
                }

                if (!filters.technologies.size) {
                    filters.technologies.add("All");
                }
            }

            updateAll();
        });

        // ------------------------------------------------------------
        // 16.4 Manufacturer
        // ------------------------------------------------------------

        manufacturerSelect.on("change", function () {
            if (compare && !highlighted) {
                return;
            }

            filters.manufacturer = this.value;

            updateAll();
        });

        // ------------------------------------------------------------
        // 16.5 Region
        // ------------------------------------------------------------

        regionSelect.on("change", function () {
            if (compare && !highlighted) {
                return;
            }

            filters.region = this.value;

            updateAll();
        });

        // ============================================================
        // 4. REUSABLE CHART COMPONENT
        // Independent filter state, common Y-axis domain
        // ============================================================

        function createChart(filters, index) {
            const width = compare ? 444 : 900;
            const height = compare ? 676 : 619;

            const summaryPanelHeight = 116;
            const summaryPanelGap = 15;
            const summaryPanelX = compare ? 12 : 35;
            const summaryPanelY = compare ? 136 : 15;

            const summaryPanelWidth = compare
                ? width - 24
                : (width - 2 * summaryPanelX - summaryPanelGap) / 2;

            const margin = {
                top: compare ? 288 : 189,
                right: compare ? 18 : 35,
                bottom: 60,
                left: compare ? 53 : 75
            };

            const innerWidth =
                width - margin.left - margin.right;

            const innerHeight =
                height - margin.top - margin.bottom;

            // ==========================================================
            // 4.1 DATA FILTERING AND AGGREGATION
            // ==========================================================

            function inDateRange(d) {
                const date =
                    `${d.year} Q${Math.ceil(d.month / 3)}`;

                return (
                    date >= filters.startDate &&
                    date <= filters.endDate
                );
            }

            function getFilteredIncidents() {
                return incidents.filter(d =>
                    inDateRange(d) &&
                    (
                        filters.region === "All" ||
                        d.region === filters.region
                    ) &&
                    (
                        filters.manufacturer === "All" ||
                        d.manufacturer === filters.manufacturer
                    )
                );
            }

            function getTechnologyAvailability(rows) {
                const ADS = d3.sum(
                    rows.filter(d => d.type === "ADS"),
                    d => d.incident_report_count
                ) > 0;

                const ADAS = d3.sum(
                    rows.filter(d => d.type === "ADAS"),
                    d => d.incident_report_count
                ) > 0;

                return {
                    All: ADS && ADAS,
                    ADS,
                    ADAS
                };
            }

            function reconcileTechnologySelections(availability) {
                if (!availability.ADS && !availability.ADAS) {
                    filters.technologies = new Set();
                    return;
                }

                if (!availability.ADS || !availability.ADAS) {
                    filters.technologies = new Set([
                        availability.ADS ? "ADS" : "ADAS"
                    ]);

                    return;
                }

                if (filters.technologies.has("All")) {
                    filters.technologies = new Set(["All"]);
                    return;
                }

                filters.technologies = new Set(
                    [...filters.technologies].filter(
                        technology => availability[technology]
                    )
                );

                if (!filters.technologies.size) {
                    filters.technologies.add("All");
                }
            }

            function createHourlySeries(
                id,
                label,
                rows,
                accessor
            ) {
                const byHour = d3.rollup(
                    rows,
                    group => d3.sum(group, accessor),
                    d => +d.hour
                );

                const total = d3.sum(
                    d3.range(24),
                    hour => byHour.get(hour) || 0
                );

                return {
                    id,
                    label,
                    total,

                    data: d3.range(24).map(hour => {
                        const count = byHour.get(hour) || 0;

                        return {
                            hour,
                            count,
                            percentage: total > 0
                                ? 100 * count / total
                                : null
                        };
                    })
                };
            }

            function aggregateHourly() {
                const filteredTraffic = traffic.filter(d =>
                    inDateRange(d) &&
                    (
                        filters.region === "All" ||
                        d.region === filters.region
                    )
                );

                const filteredIncidents =
                    getFilteredIncidents();

                const availability =
                    getTechnologyAvailability(filteredIncidents);

                reconcileTechnologySelections(availability);

                const trafficSeries = createHourlySeries(
                    "traffic",
                    "General Traffic",
                    filteredTraffic,
                    d => d.traffic_volume
                );

                const series = [];

                if (trafficSeries.total > 0) {
                    series.push(trafficSeries);
                }

                for (const technology of filters.technologies) {
                    const incidentSeries = createHourlySeries(
                        technology.toLowerCase(),

                        technology === "All"
                            ? "ADS + ADAS"
                            : technology,

                        technology === "All"
                            ? filteredIncidents
                            : filteredIncidents.filter(
                                d => d.type === technology
                            ),

                        d => d.incident_report_count
                    );

                    if (incidentSeries.total > 0) {
                        series.push(incidentSeries);
                    }
                }

                return {
                    series,
                    availability,

                    totalTraffic: trafficSeries.total,

                    totalIncidents: d3.sum(
                        series.filter(d => d.id !== "traffic"),
                        d => d.total
                    ),

                    filteredTraffic,
                    filteredIncidents,

                    displayedIncidents: filteredIncidents.filter(d =>
                        filters.technologies.has("All") ||
                        filters.technologies.has(d.type)
                    )
                };
            }

            function getUniqueNames(values) {
                return [
                    ...new Set(
                        values
                            .filter(d =>
                                d != null &&
                                String(d).trim() !== "" &&
                                String(d).trim() !== "All"
                            )
                            .map(d => String(d).trim())
                    )
                ].sort((a, b) =>
                    a.localeCompare(b, undefined, {
                        sensitivity: "base"
                    })
                );
            }

            function getSelectionSummary(result) {
                let regions = filters.region === "All"
                    ? getUniqueNames([
                        ...result.filteredTraffic
                            .filter(d => +d.traffic_volume > 0)
                            .map(d => d.region),

                        ...result.displayedIncidents
                            .filter(d => +d.incident_report_count > 0)
                            .map(d => d.region)
                    ])
                    : [filters.region];

                let manufacturers = filters.manufacturer === "All"
                    ? getUniqueNames(
                        result.displayedIncidents
                            .filter(d => +d.incident_report_count > 0)
                            .map(d => d.manufacturer)
                    )
                    : [filters.manufacturer];

                const regionScopeFallback =
                    !regions.length;

                const manufacturerScopeFallback =
                    !manufacturers.length;

                if (regionScopeFallback) {
                    regions = getUniqueNames(availableRegions);
                }

                if (manufacturerScopeFallback) {
                    manufacturers = getUniqueNames(
                        incidents.map(d => d.manufacturer)
                    );
                }

                return {
                    regions,
                    manufacturers,
                    regionScopeFallback,
                    manufacturerScopeFallback
                };
            }

            let currentResult = aggregateHourly();

            const initialMax = d3.max(
                currentResult.series,
                series => d3.max(
                    series.data,
                    d => d.percentage ?? 0
                )
            ) || 1;

            const x = d3.scaleLinear()
                .domain([0, 24])
                .range([0, innerWidth]);

            const y = d3.scaleLinear()
                .domain(
                    d3.scaleLinear()
                        .domain([0, initialMax * 1.1])
                        .nice()
                        .domain()
                )
                .range([innerHeight, 0]);

            // ==========================================================
            // 5. CREATE CHART PANEL AND SVG
            // ==========================================================

            const panel = charts.append("div")
                .style("position", "relative")
                .style("min-width", "0")
                .style("border-radius", "8px")
                .style(
                    "cursor",
                    compare ? "pointer" : "default"
                )
                .attr("tabindex", compare ? 0 : null)
                .attr(
                    "aria-label",
                    `Chart ${index === 0 ? "A" : "B"}`
                )
                .on("click", () => selectChart(index))
                .on("keydown", event => {
                    if (
                        event.target === panel.node() &&
                        (
                            event.key === "Enter" ||
                            event.key === " "
                        )
                    ) {
                        event.preventDefault();

                        selectChart(index);
                    }
                });

            const heading = panel.append("div")
                .style("display", compare ? "flex" : "none")
                .style("justify-content", "space-between")
                .style("padding", "8px 12px")
                .style("font-size", "13px")
                .style("font-weight", "600");

            heading.append("span")
                .text(`Chart ${index === 0 ? "A" : "B"}`);

            const indicator = heading.append("span")
                .style("font-size", "11px");

            const svg = panel.append("svg")
                .attr("viewBox", [0, 0, width, height])
                .style("display", "block")
                .style("width", "100%")
                .style("height", "auto");

            // ----------------------------------------------------------
            // Click-activated information popup
            // ----------------------------------------------------------

            const popup = panel.append("div")
                .style("display", "none")
                .style("position", "absolute")
                .style("z-index", "20")
                .style("background", colors.header)
                .style("color", colors.primaryText)
                .style("border", `1px solid ${colors.border}`)
                .style("border-radius", "6px")
                .style("box-shadow", "0 4px 16px #00000066")
                .style("padding", "10px")
                .style("font-size", "12px")
                .style("max-height", "220px")
                .style("overflow-y", "auto")
                .style("overflow-wrap", "anywhere");

            let popupAnchor = null;

            function closePopup() {
                if (popupAnchor) {
                    d3.select(popupAnchor)
                        .attr("aria-expanded", "false");
                }

                popupAnchor = null;

                popup.style("display", "none");
            }

            popup.on("click", event => {
                event.stopPropagation();
            });

            function openPopup(node, title, names, fallback) {
                if (popupAnchor === node) {
                    closePopup();
                    return;
                }

                closePopup();

                popupAnchor = node;

                d3.select(node)
                    .attr("aria-expanded", "true");

                popup.selectAll("*").remove();

                const popupHeading = popup.append("div")
                    .style("display", "flex")
                    .style("justify-content", "space-between")
                    .style("gap", "8px")
                    .style("margin-bottom", "6px");

                popupHeading.append("strong")
                    .text(
                        title +
                        (fallback ? " — selected scope" : "")
                    );

                popupHeading.append("button")
                    .attr("type", "button")
                    .attr("aria-label", "Close list")
                    .style("cursor", "pointer")
                    .text("×")
                    .on("click", closePopup);

                popup.selectAll("div.name")
                    .data(names)
                    .join("div")
                    .attr("class", "name")
                    .style("padding", "3px 0")
                    .text(d => d);

                if (!names.length) {
                    popup.append("div")
                        .text("None available");
                }

                const anchor =
                    node.getBoundingClientRect();

                const bottom = selectionContent
                    .node()
                    .getBoundingClientRect()
                    .bottom;

                const bounds = panel
                    .node()
                    .getBoundingClientRect();

                const popupWidth = Math.min(
                    320,
                    bounds.width - 12
                );

                popup
                    .style(
                        "width",
                        `${Math.max(0, popupWidth)}px`
                    )
                    .style("box-sizing", "border-box")
                    .style(
                        "left",
                        `${Math.max(
                            6,
                            Math.min(
                                anchor.left - bounds.left,
                                bounds.width - popupWidth - 6
                            )
                        )}px`
                    )
                    .style(
                        "top",
                        `${bottom - bounds.top}px`
                    )
                    .style("display", "block");
            }

            // ==========================================================
            // 8. FILTER SUMMARY AND INCIDENT COUNT
            // ==========================================================

            const legendPanel = svg.append("g")
                .attr("class", "legend-panel")
                .attr(
                    "transform",
                    `translate(${summaryPanelX},${summaryPanelY})`
                )
                .attr("font-family", "system-ui, sans-serif");

            legendPanel.append("rect")
                .attr("width", summaryPanelWidth)
                .attr("height", summaryPanelHeight)
                .attr("rx", 6)
                .attr("fill", colors.header)
                .attr("stroke", colors.border);

            legendPanel.append("text")
                .attr("x", 15)
                .attr("y", 24)
                .attr("font-size", 12)
                .attr("font-weight", 600)
                .attr("fill", colors.secondaryText)
                .text("Reported Incidents");

            const incidentCountText = legendPanel.append("text")
                .attr("x", 15)
                .attr("y", 63)
                .attr("font-size", 32)
                .attr("font-weight", 600)
                .attr("fill", colors.primaryText)
                .style("font-variant-numeric", "tabular-nums");

            const dateRangeText = legendPanel.append("text")
                .attr("x", 15)
                .attr("y", 90)
                .attr("font-size", 12)
                .attr("fill", colors.secondaryText);

            const legendDividerX = 205;

            legendPanel.append("line")
                .attr("x1", 205)
                .attr("x2", 205)
                .attr("y1", 14)
                .attr("y2", 102)
                .attr("stroke", colors.divider);

            function updateIncidentCount(count) {
                incidentCountText.text(
                    d3.format(",")(count)
                );
            }

            function updateDateRangeText() {
                dateRangeText.text(
                    filters.startDate === filters.endDate
                        ? filters.startDate
                        : `${filters.startDate} – ${filters.endDate}`
                );
            }

            updateIncidentCount(currentResult.totalIncidents);
            updateDateRangeText();

            // ==========================================================
            // 9. CHART PLOTTING AREA
            // ==========================================================

            const g = svg.append("g")
                .attr(
                    "transform",
                    `translate(${margin.left},${margin.top})`
                );

            const grid = g.append("g")
                .attr("stroke", colors.grid)
                .attr("stroke-opacity", 0.7);

            const xAxis = g.append("g")
                .attr(
                    "transform",
                    `translate(0,${innerHeight})`
                )
                .call(
                    d3.axisBottom(x)
                        .tickValues(d3.range(25))
                        .tickFormat(d =>
                            d % (compare ? 6 : 2)
                                ? ""
                                : d === 12
                                    ? "Noon"
                                    : `${d % 12 || 12}:00 ${d % 24 < 12 ? "AM" : "PM"}`
                        )
                );

            xAxis.select(".domain")
                .attr("stroke", colors.secondaryText);

            xAxis.selectAll("text")
                .style("text-anchor", "middle")
                .style(
                    "font-weight",
                    d => d === 12 ? "700" : "400"
                );

            xAxis.selectAll(".tick line")
                .attr("y2", d => d % 2 ? 3 : 6);

            const yAxis = g.append("g");

            const yAxisGenerator = () =>
                d3.axisLeft(y)
                    .ticks(6)
                    .tickFormat(d => `${d}%`);

            grid.selectAll("line")
                .data(y.ticks(6), d => d)
                .join("line")
                .attr("x1", 0)
                .attr("x2", innerWidth)
                .attr("y1", d => y(d))
                .attr("y2", d => y(d));

            yAxis.call(yAxisGenerator());

            yAxis.select(".domain").remove();

            // ==========================================================
            // 10. AXIS LABELS
            // ==========================================================

            svg.append("text")
                .attr("x", margin.left + innerWidth / 2)
                .attr("y", height - 12)
                .attr("text-anchor", "middle")
                .attr("font-size", 13)
                .text("Hour of Day");

            svg.append("text")
                .attr("transform", "rotate(-90)")
                .attr(
                    "x",
                    -(margin.top + innerHeight / 2)
                )
                .attr("y", 20)
                .attr("text-anchor", "middle")
                .attr("font-size", 13)
                .text("Percentage of Total (%)");

            // ==========================================================
            // 11. LINE GENERATOR
            // ==========================================================

            function makeLine(yScale) {
                const line = d3.line()
                    .defined(d => d.percentage != null)
                    .x(d => x(d.hour))
                    .y(d => yScale(d.percentage));

                return data => data.length
                    ? line([
                        ...data,
                        {...data[0], hour: 24}
                    ])
                    : null;
            }

            function getSegmentNormal(a, b) {
                const dx = b[0] - a[0];
                const dy = b[1] - a[1];

                const length = Math.hypot(dx, dy);

                return length < 1e-9
                    ? [0, 1]
                    : [-dy / length, dx / length];
            }

            function createOffsetBoundary(points, distance) {
                if (points.length < 2) {
                    return points.map(point => [...point]);
                }

                const normals = points.slice(1).map(
                    (point, i) =>
                        getSegmentNormal(points[i], point)
                );

                const output = [];

                const offset = (point, normal) => [
                    point[0] + normal[0] * distance,
                    point[1] + normal[1] * distance
                ];

                output.push(
                    offset(points[0], normals[0])
                );

                for (let i = 1; i < points.length - 1; i++) {
                    const a = normals[i - 1];
                    const b = normals[i];

                    const denominator =
                        1 + a[0] * b[0] + a[1] * b[1];

                    const ox =
                        distance * (a[0] + b[0]) / denominator;

                    const oy =
                        distance * (a[1] + b[1]) / denominator;

                    if (
                        denominator < 1e-6 ||
                        Math.hypot(ox, oy) > Math.abs(distance) * 4
                    ) {
                        output.push(
                            offset(points[i], a),
                            offset(points[i], b)
                        );
                    } else {
                        output.push([
                            points[i][0] + ox,
                            points[i][1] + oy
                        ]);
                    }
                }

                output.push(
                    offset(
                        points.at(-1),
                        normals.at(-1)
                    )
                );

                return output;
            }

            function makeAggregateHalf(data, yScale, side) {
                if (!data.length) {
                    return null;
                }

                const segments = [];
                let points = [];

                for (const d of [
                    ...data,
                    {...data[0], hour: 24}
                ]) {
                    if (
                        d.percentage == null ||
                        !Number.isFinite(d.percentage)
                    ) {
                        if (points.length > 1) {
                            segments.push(points);
                        }

                        points = [];
                    } else {
                        points.push([
                            x(d.hour),
                            yScale(d.percentage)
                        ]);
                    }
                }

                if (points.length > 1) {
                    segments.push(points);
                }

                const path = d3.path();

                for (const points of segments) {
                    const boundary = createOffsetBoundary(
                        points,
                        side * strokeWidths.aggregate / 2
                    );

                    path.moveTo(...points[0]);

                    points.slice(1).forEach(point => {
                        path.lineTo(...point);
                    });

                    boundary.reverse().forEach(point => {
                        path.lineTo(...point);
                    });

                    path.closePath();
                }

                return path.toString() || null;
            }

            // ==========================================================
            // 12. DRAW DATA LINES
            // ==========================================================

            const lineLayer = g.append("g")
                .attr("class", "series-layer");

            function configureSeriesPaths(group, series) {
                return group.selectAll("path")
                    .data(getSeriesStrokes(series.id))
                    .join("path")
                    .attr(
                        "fill",
                        d => series.id === "all"
                            ? d.color
                            : "none"
                    )
                    .attr(
                        "stroke",
                        d => series.id === "all"
                            ? "none"
                            : d.color
                    )
                    .attr(
                        "stroke-width",
                        d => series.id === "all"
                            ? 0
                            : d.width
                    )
                    .attr("stroke-linejoin", "round")
                    .attr("transform", null);
            }

            function renderSeriesPaths(
                paths,
                series,
                data,
                yScale
            ) {
                paths.attr("d", d =>
                    series.id === "all"
                        ? makeAggregateHalf(data, yScale, d.side)
                        : makeLine(yScale)(data)
                );
            }

            function initializeSeries(series, yScale) {
                this.__displayedData = series.data.map(
                    d => ({...d})
                );

                renderSeriesPaths(
                    configureSeriesPaths(
                        d3.select(this),
                        series
                    ),
                    series,
                    series.data,
                    yScale
                );
            }

            lineLayer.selectAll(".data-series")
                .data(currentResult.series, d => d.id)
                .join("g")
                .attr("class", "data-series")
                .attr("opacity", 1)
                .each(function (series) {
                    initializeSeries.call(this, series, y);
                });

            // ==========================================================
            // 13. LEGEND
            // ==========================================================

            const legend = legendPanel.append("g")
                .attr(
                    "transform",
                    `translate(${legendDividerX + 15},0)`
                );

            function ordered(series) {
                return [
                    ...series.filter(d => d.id !== "traffic"),
                    ...series.filter(d => d.id === "traffic")
                ];
            }

            function updateLegend(series) {
                const entries = ordered(series);

                const first =
                    summaryPanelHeight / 2 -
                    (entries.length - 1) * 13;

                legend.selectAll(".legend-item")
                    .data(entries, d => d.id)
                    .join("g")
                    .attr("class", "legend-item")
                    .attr(
                        "transform",
                        (d, i) => `translate(0,${first + i * 26})`
                    )
                    .each(function (series) {
                        const item = d3.select(this);

                        swatch(item, series.id);

                        item.selectAll("text")
                            .data([series])
                            .join("text")
                            .attr("x", 40)
                            .attr("y", 4)
                            .attr("font-size", 12)
                            .attr("fill", colors.primaryText)
                            .text(d => d.label);
                    });

                legend.selectAll(".empty-legend-label")
                    .data(
                        entries.length
                            ? []
                            : ["No data displayed"]
                    )
                    .join("text")
                    .attr("class", "empty-legend-label")
                    .attr("y", summaryPanelHeight / 2 + 4)
                    .attr("font-size", 12)
                    .attr("fill", colors.secondaryText)
                    .text(d => d);
            }

            updateLegend(currentResult.series);

            // ==========================================================
            // 14. COMPACT SELECTION SUMMARY
            // First three entries and click-activated full lists
            // ==========================================================

            const selectionPanel = svg.append("g")
                .attr(
                    "transform",
                    `translate(${
                        compare
                            ? summaryPanelX
                            : summaryPanelX + summaryPanelWidth + summaryPanelGap
                    },${compare ? 8 : summaryPanelY})`
                );

            const selectionHeight =
                compare ? 120 : 140;

            const selectionPanelBackground =
                selectionPanel.append("rect")
                    .attr("width", summaryPanelWidth)
                    .attr("height", selectionHeight)
                    .attr("rx", 6)
                    .attr("fill", colors.header)
                    .attr("stroke", colors.border);

            const selectionContent =
                selectionPanel.append("foreignObject")
                    .attr("x", 12)
                    .attr("y", 5)
                    .attr("width", summaryPanelWidth - 24)
                    .attr("height", selectionHeight - 10)
                    .append("xhtml:div")
                    .style("font-family", "system-ui, sans-serif")
                    .style("display", "flex")
                    .style("flex-direction", "column")
                    .style("justify-content", "center")
                    .style("height", "100%")
                    .style("gap", "4px");

            function summaryField() {
                const field = selectionContent
                    .append("xhtml:div")
                    .style("min-width", "0");

                const label = field.append("xhtml:button")
                    .attr("type", "button")
                    .attr("aria-expanded", "false")
                    .style("background", "transparent")
                    .style("border", "0")
                    .style("padding", "0")
                    .style("text-align", "left")
                    .style("font-size", "13px")
                    .style("font-weight", "600")
                    .style("cursor", "pointer")
                    .style("color", colors.secondaryText);

                const preview = field.append("xhtml:div")
                    .style("font-size", "11px")
                    .style("line-height", "14px")
                    .style("color", colors.secondaryText)
                    .style("overflow-wrap", "anywhere")
                    .style("display", "-webkit-box")
                    .style("-webkit-box-orient", "vertical")
                    .style("-webkit-line-clamp", "2")
                    .style("overflow", "hidden");

                return {
                    label,
                    preview
                };
            }

            const regionSummaryLabel =
                summaryField();

            const manufacturerSummaryLabel =
                summaryField();

            const emptyMessage = svg.append("text")
                .attr("x", margin.left)
                .attr("y", margin.top - 20)
                .attr("font-family", "system-ui, sans-serif")
                .attr("font-size", compare ? 10 : 12)
                .attr("fill", colors.warningText);

            function updateSelectionPanel(
                result,
                transition = null
            ) {
                closePopup();

                const summary = getSelectionSummary(result);

                const noIncidents =
                    result.totalIncidents === 0;

                const fields = [
                    [
                        regionSummaryLabel,
                        summary.regions,
                        "Regions",
                        summary.regionScopeFallback
                    ],
                    [
                        manufacturerSummaryLabel,
                        summary.manufacturers,
                        "Manufacturers",
                        summary.manufacturerScopeFallback
                    ]
                ];

                for (const [field, names, name, fallback] of fields) {
                    const title = `${name} (${names.length})`;

                    const {label, preview} = field;

                    preview.text(
                        names.length
                            ? names.slice(0, 3).join(", ") +
                            (names.length > 3 ? " …" : "")
                            : "None available"
                    );

                    label
                        .text(title + "  ⓘ")
                        .attr("aria-label", `Show ${title}`)
                        .style(
                            "color",
                            noIncidents
                                ? colors.warningText
                                : colors.secondaryText
                        )
                        .on("click", function (event) {
                            event.stopPropagation();

                            openPopup(
                                this,
                                title,
                                names,
                                fallback
                            );
                        })
                        .on("keydown", event => {
                            if (event.key === "Escape") {
                                event.stopPropagation();

                                closePopup();
                            }
                        });
                }

                emptyMessage.selectAll("tspan")
                    .data(
                        noIncidents
                            ? [
                                "No reported incidents match the selected filters.",

                                result.totalTraffic > 0
                                    ? "Only general traffic is displayed."
                                    : "No general traffic data is available."
                            ]
                            : []
                    )
                    .join("tspan")
                    .attr("x", margin.left)
                    .attr("dy", (d, i) => i ? 12 : 0)
                    .text(d => d);

                (
                    transition
                        ? selectionPanelBackground.transition(transition)
                        : selectionPanelBackground
                )
                    .attr(
                        "fill",
                        noIncidents
                            ? colors.warningBackground
                            : colors.header
                    )
                    .attr(
                        "stroke",
                        noIncidents
                            ? colors.warningBorder
                            : colors.border
                    );
            }

            updateSelectionPanel(currentResult);

            // ==========================================================
            // 15. SHARED ANIMATED CHART UPDATE
            // ==========================================================

            let displayedY = y.copy();
            let isChartTransitioning = false;
            let chartUpdateVersion = 0;

            function animateSeries(
                group,
                series,
                fromY,
                toY,
                transition
            ) {
                const node = group.node();

                const from =
                    node.__displayedData || series.data;

                const interpolateDomain = d3.interpolateArray(
                    fromY.domain(),
                    toY.domain()
                );

                group.transition(transition)
                    .attr("opacity", 1)
                    .tween("series", function () {
                        const paths = d3.select(this)
                            .selectAll("path");

                        return progress => {
                            const yScale = fromY.copy()
                                .domain(
                                    interpolateDomain(progress)
                                );

                            const data = series.data.map((d, i) => ({
                                ...d,

                                percentage:
                                    from[i]?.percentage == null ||
                                    d.percentage == null
                                        ? d.percentage
                                        : d3.interpolateNumber(
                                            from[i].percentage,
                                            d.percentage
                                        )(progress)
                            }));

                            renderSeriesPaths(
                                paths,
                                series,
                                data,
                                yScale
                            );

                            node.__displayedData = data;
                        };
                    });
            }

            function updateChart(next, nextDomain) {
                hideTooltip();

                const version = ++chartUpdateVersion;

                isChartTransitioning = true;

                svg.interrupt();
                svg.selectAll("*").interrupt();

                const fromY = displayedY.copy();

                const nextY = y.copy()
                    .domain(nextDomain);

                const transition = svg.transition()
                    .duration(transitionDuration)
                    .ease(transitionEase);

                const interpolateDomain = d3.interpolateArray(
                    fromY.domain(),
                    nextY.domain()
                );

                transition
                    .tween(
                        "displayed-y-domain",
                        () => progress => {
                            displayedY.domain(
                                interpolateDomain(progress)
                            );
                        }
                    )
                    .on(
                        "end.tooltip interrupt.tooltip cancel.tooltip",
                        () => {
                            if (version === chartUpdateVersion) {
                                isChartTransitioning = false;
                            }
                        }
                    );

                const join = lineLayer.selectAll(".data-series")
                    .data(next.series, d => d.id);

                join.exit()
                    .transition(transition)
                    .attr("opacity", 0)
                    .remove();

                join.enter()
                    .append("g")
                    .attr("class", "data-series")
                    .attr("opacity", 0)
                    .each(function (series) {
                        initializeSeries.call(
                            this,
                            series,
                            fromY
                        );
                    })
                    .merge(join)
                    .order()
                    .each(function (series) {
                        const group = d3.select(this);

                        configureSeriesPaths(
                            group,
                            series
                        );

                        animateSeries(
                            group,
                            series,
                            fromY,
                            nextY,
                            transition
                        );
                    });

                y.domain(nextY.domain());

                yAxis.transition(transition)
                    .call(yAxisGenerator());

                yAxis.select(".domain").remove();

                grid.selectAll("line")
                    .data(y.ticks(6), d => d)
                    .join(
                        enter => enter.append("line")
                            .attr("x1", 0)
                            .attr("x2", innerWidth)
                            .attr("y1", d => fromY(d))
                            .attr("y2", d => fromY(d))
                            .attr("opacity", 0),

                        update => update,

                        exit => exit.transition(transition)
                            .attr("opacity", 0)
                            .remove()
                    )
                    .transition(transition)
                    .attr("opacity", 1)
                    .attr("y1", d => y(d))
                    .attr("y2", d => y(d));

                updateLegend(next.series);
                updateDateRangeText();
                updateIncidentCount(next.totalIncidents);
                updateSelectionPanel(next, transition);

                currentResult = next;
            }

            // ==========================================================
            // 16.7 INTERACTIVE TOOLTIPS
            // Preserves v0.9.1 behavior without background shading
            // ==========================================================

            let hoveredHour = null;

            const tc = tooltipConfig;

            const formatTooltipPercentage =
                d3.format(".2f");

            const formatTooltipCount =
                d3.format(",.0f");

            function formatTooltipHour(hour) {
                hour = ((hour % 24) + 24) % 24;

                return `${hour % 12 || 12}:00 ${hour < 12 ? "AM" : "PM"}`;
            }

            function formatHourlyInterval(hour) {
                return (
                    `${formatTooltipHour(hour)} – ` +
                    `${formatTooltipHour(hour + 1)}`
                );
            }

            const hoverLayer = g.append("g")
                .attr("class", "hover-layer")
                .style("display", "none")
                .style("pointer-events", "none");

            const hoverGuide = hoverLayer.append("line")
                .attr("y1", 0)
                .attr("y2", innerHeight)
                .attr("stroke", tc.guideColor)
                .attr("stroke-width", 1.2)
                .attr("stroke-dasharray", tc.guideDashArray);

            const hoverMarkers = hoverLayer.append("g");

            const tooltip = g.append("g")
                .attr("class", "hourly-tooltip")
                .attr("font-family", "system-ui, sans-serif")
                .style("display", "none")
                .style("pointer-events", "none");

            const tooltipShadow = tooltip.append("rect")
                .attr("x", 3)
                .attr("y", 3)
                .attr("width", tc.width)
                .attr("rx", 7)
                .attr("fill", "#000000")
                .attr("opacity", tc.shadowOpacity);

            const tooltipBackground = tooltip.append("rect")
                .attr("width", tc.width)
                .attr("rx", 7)
                .attr("fill", tc.background)
                .attr("stroke", tc.border);

            const tooltipTitle = tooltip.append("text")
                .attr("x", tc.padding)
                .attr("y", 22)
                .attr("font-size", 14)
                .attr("font-weight", 700)
                .attr("fill", colors.primaryText);

            tooltip.append("text")
                .attr("x", tc.padding)
                .attr("y", 40)
                .attr("font-size", 10)
                .attr("fill", colors.secondaryText)
                .text("Hourly share of each series total");

            tooltip.append("line")
                .attr("x1", tc.padding)
                .attr("x2", tc.width - tc.padding)
                .attr("y1", 50)
                .attr("y2", 50)
                .attr("stroke", colors.divider);

            const tooltipRows = tooltip.append("g");

            function getTooltipData(hour) {
                return ordered(currentResult.series)
                    .map(series => ({
                        id: series.id,
                        label: series.label,

                        ...series.data.find(
                            d => d.hour === hour
                        )
                    }))
                    .filter(d =>
                        d.percentage != null &&
                        Number.isFinite(d.percentage)
                    );
            }

            function updateHoverMarkers(data, hour) {
                const radius = tc.markerRadius;

                hoverMarkers.selectAll(".hover-marker")
                    .data(data, d => d.id)
                    .join("g")
                    .attr("class", "hover-marker")
                    .attr(
                        "transform",
                        d => `translate(${x(hour)},${y(d.percentage)})`
                    )
                    .each(function (d) {
                        const marker = d3.select(this);

                        const strokes =
                            getSeriesStrokes(d.id);

                        const all =
                            d.id === "all";

                        marker.selectAll("circle")
                            .data([d])
                            .join("circle")
                            .attr("r", radius)
                            .attr("fill", "white")
                            .attr(
                                "stroke",
                                all ? "none" : strokes[0].color
                            )
                            .attr(
                                "stroke-width",
                                all ? 0 : tc.markerStrokeWidth
                            );

                        marker.selectAll("path")
                            .data(all ? strokes : [])
                            .join("path")
                            .attr(
                                "d",
                                (d, i) =>
                                    `M${-radius},0 A${radius},${radius} 0 0,${i === 0 ? 1 : 0} ${radius},0`
                            )
                            .attr("fill", "none")
                            .attr("stroke", d => d.color)
                            .attr(
                                "stroke-width",
                                tc.markerStrokeWidth
                            );
                    });
            }

            function updateTooltipRows(data) {
                tooltipRows.selectAll(".tooltip-row")
                    .data(data, d => d.id)
                    .join("g")
                    .attr("class", "tooltip-row")
                    .attr(
                        "transform",
                        (d, i) =>
                            `translate(0,${tc.headerHeight + i * tc.rowHeight})`
                    )
                    .each(function (series) {
                        const row = d3.select(this);

                        const swatchGroup = row
                            .selectAll(".tooltip-swatch-group")
                            .data([series])
                            .join("g")
                            .attr("class", "tooltip-swatch-group")
                            .attr(
                                "transform",
                                `translate(${tc.padding},0)`
                            );

                        swatch(
                            swatchGroup,
                            series.id,
                            22
                        );

                        row.selectAll(".tooltip-series-label")
                            .data([series])
                            .join("text")
                            .attr("class", "tooltip-series-label")
                            .attr("x", tc.padding + 30)
                            .attr("y", 4)
                            .attr("font-size", 12)
                            .attr("font-weight", 600)
                            .attr("fill", colors.primaryText)
                            .text(d => d.label);

                        row.selectAll(".tooltip-percentage")
                            .data([series])
                            .join("text")
                            .attr("class", "tooltip-percentage")
                            .attr("x", tc.width - tc.padding)
                            .attr("y", 4)
                            .attr("text-anchor", "end")
                            .attr("font-size", 14)
                            .attr("font-weight", 600)
                            .attr("fill", colors.primaryText)
                            .style(
                                "font-variant-numeric",
                                "tabular-nums"
                            )
                            .text(
                                d => `${formatTooltipPercentage(d.percentage)}%`
                            );

                        row.selectAll(".tooltip-count")
                            .data([series])
                            .join("text")
                            .attr("class", "tooltip-count")
                            .attr("x", tc.padding + 30)
                            .attr("y", 19)
                            .attr("font-size", 11)
                            .attr("fill", colors.secondaryText)
                            .text(d =>
                                `${formatTooltipCount(d.count)} ${
                                    d.id === "traffic"
                                        ? "vehicle counts"
                                        : "reported incidents"
                                }`
                            );
                    });
            }

            function positionTooltip(hour, tooltipHeight) {
                const pointX = x(hour);

                let tx = pointX + tc.offset;

                if (tx + tc.width + 3 > innerWidth) {
                    tx = pointX - tc.offset - tc.width;
                }

                tx = Math.max(
                    0,
                    Math.min(
                        tx,
                        innerWidth - tc.width - 3
                    )
                );

                const ty = Math.max(
                    0,
                    Math.min(
                        tc.topOffset,
                        innerHeight - tooltipHeight - 3
                    )
                );

                tooltip.attr(
                    "transform",
                    `translate(${tx},${ty})`
                );
            }

            function showTooltip(hour) {
                if (
                    isChartTransitioning ||
                    !currentResult.series.length
                ) {
                    hideTooltip();
                    return;
                }

                hour = Math.max(
                    0,
                    Math.min(23, hour)
                );

                const data = getTooltipData(hour);

                if (!data.length) {
                    hideTooltip();
                    return;
                }

                if (hoveredHour === hour) {
                    return;
                }

                hoveredHour = hour;

                hoverGuide
                    .attr("x1", x(hour))
                    .attr("x2", x(hour));

                hoverLayer.style("display", null);

                updateHoverMarkers(data, hour);

                tooltipTitle.text(
                    formatHourlyInterval(hour)
                );

                updateTooltipRows(data);

                const tooltipHeight =
                    tc.headerHeight +
                    data.length * tc.rowHeight;

                tooltipBackground
                    .attr("height", tooltipHeight);

                tooltipShadow
                    .attr("height", tooltipHeight);

                positionTooltip(
                    hour,
                    tooltipHeight
                );

                tooltip.style("display", null);
            }

            function hideTooltip() {
                hoveredHour = null;

                hoverLayer.style("display", "none");
                tooltip.style("display", "none");
            }

            function handleTooltipPointer(event) {
                if (
                    isChartTransitioning ||
                    !currentResult.series.length
                ) {
                    hideTooltip();
                    return;
                }

                const [px, py] = d3.pointer(
                    event,
                    g.node()
                );

                if (
                    px < 0 ||
                    px > innerWidth ||
                    py < 0 ||
                    py > innerHeight
                ) {
                    hideTooltip();
                    return;
                }

                showTooltip(
                    Math.max(
                        0,
                        Math.min(
                            23,
                            Math.round(x.invert(px))
                        )
                    )
                );
            }

            g.append("rect")
                .attr("class", "tooltip-interaction-overlay")
                .attr("width", innerWidth)
                .attr("height", innerHeight)
                .attr("fill", "transparent")
                .style("pointer-events", "all")
                .style("cursor", "crosshair")
                .on(
                    "pointerenter.tooltip",
                    handleTooltipPointer
                )
                .on(
                    "pointermove.tooltip",
                    handleTooltipPointer
                )
                .on(
                    "pointerleave.tooltip",
                    hideTooltip
                )
                .on(
                    "pointercancel.tooltip",
                    hideTooltip
                );

            // ----------------------------------------------------------
            // Reusable chart component interface
            // ----------------------------------------------------------

            return {
                hideTooltip,

                closePopup,

                contains: node =>
                    panel.node().contains(node),

                dismissPopupOutside(node) {
                    if (
                        popupAnchor &&
                        !popup.node().contains(node) &&
                        !popupAnchor.contains(node)
                    ) {
                        closePopup();
                    }
                },

                compute: aggregateHourly,

                result: () => currentResult,

                update: updateChart,

                select(on) {
                    panel.style(
                        "box-shadow",
                        on
                            ? "0 0 0 2px #6aa6ff, 0 0 10px #6aa6ff33"
                            : "none"
                    );

                    indicator
                        .text(
                            on
                                ? "Editing"
                                : "Click to edit"
                        )
                        .style(
                            "color",
                            on
                                ? colors.ads
                                : colors.secondaryText
                        );
                },

                destroy() {
                    closePopup();

                    svg.interrupt();
                    svg.selectAll("*").interrupt();

                    panel.remove();
                }
            };
        }

        // ============================================================
        // 17. RETURN VISUALIZATION
        // ============================================================

        rebuild();

        return root.node();
    }
;

const _6 = function hourlyData(traffic, incidents, d3) {
        // Version 1: Default selections (all data)
        const startYear = 2022;
        const startMonth = 1;
        const endYear = 2025;
        const endMonth = 12;

        const selectedRegion = "All";
        const selectedTechnology = "All";
        const selectedManufacturer = "All";

        // Helper for inclusive month-range filtering
        const inDateRange = d => {
            const date = d.year * 12 + d.month;
            return date >= startYear * 12 + startMonth
                && date <= endYear * 12 + endMonth;
        };

        // Apply shared filters to traffic
        const filteredTraffic = traffic.filter(d =>
            inDateRange(d) &&
            (selectedRegion === "All" || d.region === selectedRegion)
        );

        // Apply shared and incident-specific filters
        const filteredIncidents = incidents.filter(d =>
            inDateRange(d) &&
            (selectedRegion === "All" || d.region === selectedRegion) &&
            (selectedTechnology === "All" || d.type === selectedTechnology) &&
            (selectedManufacturer === "All" || d.manufacturer === selectedManufacturer)
        );

        // Aggregate traffic volume by hour
        const trafficByHour = d3.rollup(
            filteredTraffic,
            v => d3.sum(v, d => d.traffic_volume),
            d => d.hour
        );

        // Aggregate incidents by hour
        const incidentsByHour = d3.rollup(
            filteredIncidents,
            v => d3.sum(v, d => d.incident_report_count),
            d => d.hour
        );

        // Calculate totals after filtering
        const totalTraffic = d3.sum(trafficByHour.values());
        const totalIncidents = d3.sum(incidentsByHour.values());

        // Generate 24 hourly records
        return d3.range(24).map(hour => ({
            hour,
            traffic_pct: totalTraffic > 0
                ? 100 * (trafficByHour.get(hour) || 0) / totalTraffic
                : null,
            incident_pct: totalIncidents > 0
                ? 100 * (incidentsByHour.get(hour) || 0) / totalIncidents
                : null
        }));
    }
;

const _5 = function validation(traffic, d3, incidents) {
        const regions = data => [...new Set(data.map(d => d.region))].sort();
        const years = data => [...new Set(data.map(d => d.year))].sort();
        const hours = data => [...new Set(data.map(d => d.hour))].sort((a, b) => a - b);

        const results = [
            {
                dataset: "Traffic",
                rows: traffic.length,
                regions: regions(traffic).length,
                years: years(traffic).join(", "),
                hours: hours(traffic).length,
                total: d3.sum(traffic, d => d.traffic_volume)
            },
            {
                dataset: "Incidents",
                rows: incidents.length,
                regions: regions(incidents).length,
                years: years(incidents).join(", "),
                hours: hours(incidents).length,
                total: d3.sum(incidents, d => d.incident_report_count)
            }
        ];

        return results;
    }
;


const _3 = function incidents(FileAttachment) {
    return (
        FileAttachment("hourly_incidents_d3.csv").csv({typed: true})
    )
};

const _2 = function traffic(FileAttachment) {
    return (
        FileAttachment("hourly_traffic_d3.csv").csv({typed: true})
    )
};

export default function define(runtime) {
    const main = runtime.module();

    const files = [
        {
            name: "hourly_traffic_d3.csv",
            href: "/static/data/hourly_traffic_d3.csv",
            mimeType: "text/csv",
        },
        {
            name: "hourly_incidents_d3.csv",
            href: "/static/data/hourly_incidents_d3.csv",
            mimeType: "text/csv",
        },
    ];

    main.builtin(
        "FileAttachment",
        runtime.fileAttachments((name) => {
            const file = files.find((d) => d.name === name);
            return file ? file.href : null;
        }),
    );

    main.define("cell 1", ["md"], _1);

    main.define(
        "chart",
        ["d3", "traffic", "incidents", "invalidation"],
        _7
    );

    main.define("hourlyData", ["traffic", "incidents", "d3"], _6);
    main.define("validation", ["traffic", "d3", "incidents"], _5);
    main.define("incidents", ["FileAttachment"], _3);
    main.define("traffic", ["FileAttachment"], _2);

    return main;
}

