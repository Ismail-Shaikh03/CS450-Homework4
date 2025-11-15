import React, { Component } from "react";
import * as d3 from "d3";

class InteractiveStreamGraph extends Component {
    componentDidUpdate(prevProps){
    const chartData = this.props.csvData;
    console.log("Rendering chart with data:", chartData);
    // Don't render if data is empty
    if (!chartData || chartData.length === 0) {
        return;
    }
    if (prevProps && prevProps.csvData === chartData) {
        return;
    }
    
    // Define the LLM model names to visualize
    const llmModels = ["GPT-4", "Gemini", "PaLM-2", "Claude", "LLaMA-3.1"];

    // Write the D3.js code to create the interactive streamgraph visualization here
    const colors = {
        "GPT-4": "#e41a1c",
        "Gemini": "#377eb8",
        "PaLM-2": "#4daf4a",
        "Claude": "#984ea3",
        "LLaMA-3.1": "#ff7f00"
    };

    const svg = d3.select(".svg_parent");
    svg.selectAll("*").remove();

    const width = 900;
    const height = 500;
    const margin = { top: 40, right: 200, bottom: 60, left: 60 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    svg.attr("width", width).attr("height", height);

    const g = svg
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    let tooltip = d3.select("body").select(".tooltip-container");
    if (tooltip.empty()) {
        tooltip = d3
            .select("body")
            .append("div")
            .attr("class", "tooltip-container")
            .style("position", "absolute")
            .style("pointer-events", "none")
            .style("background", "white")
            .style("border", "1px solid #ccc")
            .style("border-radius", "4px")
            .style("padding", "8px")
            .style("box-shadow", "0 2px 6px rgba(0,0,0,0.3)")
            .style("font-family", "sans-serif")
            .style("font-size", "11px")
            .style("display", "none")
            .style("z-index", "10");
    } else {
        tooltip.style("display", "none");
    }

    const xScale = d3
        .scaleTime()
        .domain(d3.extent(chartData, d => d.Date))
        .range([0, innerWidth]);

    const stack = d3
        .stack()
        .keys(llmModels)
        .order(d3.stackOrderNone)
        .offset(d3.stackOffsetSilhouette);

    const stackedSeries = stack(chartData);

    const yExtent = [
        d3.min(stackedSeries, layer => d3.min(layer, d => d[0])),
        d3.max(stackedSeries, layer => d3.max(layer, d => d[1]))
    ];

    const yScale = d3
        .scaleLinear()
        .domain(yExtent)
        .range([innerHeight, 0]);

    const area = d3
        .area()
        .x(d => xScale(d.data.Date))
        .y0(d => yScale(d[0]))
        .y1(d => yScale(d[1]))
        .curve(d3.curveCatmullRom);

    const streamsGroup = g
        .append("g")
        .attr("class", "streams");

    streamsGroup
        .selectAll("path")
        .data(stackedSeries)
        .join("path")
        .attr("class", "stream-layer")
        .attr("d", area)
        .attr("fill", d => colors[d.key])
        .attr("opacity", 0.85)
        .on("mousemove", (event, layer) => {
            const modelName = layer.key;
            const [mouseX, mouseY] = d3.pointer(event, document.body);
            showTooltip(mouseX, mouseY, modelName);
            d3.select(event.currentTarget).attr("opacity", 1);
        })
        .on("mouseout", (event) => {
            tooltip.style("display", "none");
            d3.select(event.currentTarget).attr("opacity", 0.85);
        });

    const xAxis = d3
        .axisBottom(xScale)
        .ticks(d3.timeMonth.every(1))
        .tickFormat(d3.timeFormat("%b %Y"));

    g
        .append("g")
        .attr("transform", `translate(0,${innerHeight})`)
        .call(xAxis)
        .selectAll("text")
        .style("font-size", "9px")
        .attr("transform", "rotate(-45)")
        .style("text-anchor", "end");

    const legend = svg
        .append("g")
        .attr("class", "legend")
        .attr("transform", `translate(${margin.left + innerWidth + 20}, ${margin.top})`);

    [...llmModels].reverse().forEach((name, i) => {
        const row = legend
            .append("g")
            .attr("transform", `translate(0, ${i * 24})`);

        row
            .append("rect")
            .attr("width", 16)
            .attr("height", 16)
            .attr("fill", colors[name]);

        row
            .append("text")
            .attr("x", 24)
            .attr("y", 12)
            .attr("dominant-baseline", "middle")
            .style("font-size", "12px")
            .text(name);
    });

    function showTooltip(mouseX, mouseY, modelName) {
        const seriesData = chartData
            .filter(d => d.Date)
            .map(d => ({
                date: d.Date,
                value: d[modelName]
            }))
            .filter(d => d.value != null && !isNaN(d.value));

        tooltip.style("display", "block");
        tooltip
            .style("left", mouseX + 15 + "px")
            .style("top", mouseY - 100 + "px");

        tooltip.selectAll("*").remove();

        tooltip
            .append("div")
            .style("font-weight", "600")
            .style("margin-bottom", "4px")
            .text(modelName + " hashtag usage over time");

        const miniWidth = 230;
        const miniHeight = 160;
        const miniMargin = { top: 18, right: 10, bottom: 40, left: 32 };
        const mInnerWidth = miniWidth - miniMargin.left - miniMargin.right;
        const mInnerHeight = miniHeight - miniMargin.top - miniMargin.bottom;

        const miniSvg = tooltip
            .append("svg")
            .attr("width", miniWidth)
            .attr("height", miniHeight);

        const mg = miniSvg
            .append("g")
            .attr("transform", `translate(${miniMargin.left},${miniMargin.top})`);

        const xDomain = seriesData.map(d => d.date.getTime());
        const xScaleMini = d3
            .scaleBand()
            .domain(xDomain)
            .range([0, mInnerWidth])
            .padding(0.1);

        const yMax = d3.max(seriesData, d => d.value) || 1;

        const yScaleMini = d3
            .scaleLinear()
            .domain([0, yMax])
            .range([mInnerHeight, 0]);

        const xAxisMini = d3
            .axisBottom(xScaleMini)
            .tickValues(xDomain.filter((_, i) => i % 2 === 0))
            .tickFormat(t => d3.timeFormat("%b %y")(new Date(t)));

        const yAxisMini = d3.axisLeft(yScaleMini).ticks(4);

        mg
            .append("g")
            .attr("transform", `translate(0,${mInnerHeight})`)
            .call(xAxisMini)
            .selectAll("text")
            .style("font-size", "8px")
            .attr("transform", "rotate(-40)")
            .style("text-anchor", "end");

        mg
            .append("g")
            .call(yAxisMini)
            .selectAll("text")
            .style("font-size", "8px");

        mg
            .selectAll("rect")
            .data(seriesData)
            .join("rect")
            .attr("x", d => xScaleMini(d.date.getTime()))
            .attr("y", d => yScaleMini(d.value))
            .attr("width", xScaleMini.bandwidth())
            .attr("height", d => mInnerHeight - yScaleMini(d.value))
            .attr("fill", colors[modelName]);
    }
  }

  render() {
    return (
      <svg style={{ width: 900, height: 500,marginTop: 80 }} className="svg_parent">
        
      </svg>
    );
  }
}

export default InteractiveStreamGraph;

