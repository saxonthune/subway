import * as d3 from 'd3';
import subway from './subway.json';
import { computeTravelTimes, getSchedule } from './virtual_rider.js';

let width = 500;
let height = 500;

let svg = d3.select("body").append("svg").attr("viewBox", '0 0 ' + width + ' ' + height);
let container = svg.append('g');

let zoomed = (event) => {
  container.attr("transform", event.transform);
    container.selectAll('.stop').attr('r', (2.0 / event.transform.k));
    container.selectAll('.home').attr('r', (3.0 / event.transform.k));
}
let zoom = d3.zoom()
.scaleExtent([0.7, 5])
.on("zoom", zoomed);
svg.call(zoom);

let maxTravelTime = 70 * 60;

//let hourLine = container.append("circle").attr("class", "hour").attr("cx", width/2).attr("cy", height/2).attr('r', 60*60/maxTravelTime * 250) // .attr('opacity', 0);
let hourLineSvgSize = 60 * 60 / maxTravelTime * width;

let createHourCircle= (href) => {
    return container.append("image").attr("xlink:href", href).attr("x", (width - hourLineSvgSize) / 2).attr("y", (height - hourLineSvgSize) / 2).attr("width", hourLineSvgSize).attr("height", hourLineSvgSize);
}

let hourCircleBlank = createHourCircle(import.meta.env.BASE_URL + 'OneHourWithoutLabel.svg');
let hourCircle = createHourCircle(import.meta.env.BASE_URL + 'OneHour.svg').attr('opacity', 0);

let {stations, lines} = subway;
        
window.travelTimes = null;

let defaultStop = '127'; // times sq

let updateSelectedStationDisplay = (stationId) => {
    let stationNameElement = document.getElementById('stationName');
    if (!stationNameElement) {
        return;
    }
    
    if (!stationId) {
        stationNameElement.innerHTML = '';
        return;
    }
    
    let station = stations[stationId];
    
    let stationLine = null;
    for (let lineId of Object.keys(lines)) {
        if (lines[lineId].stations.includes(stationId)) {
            stationLine = lineId;
            break;
        }
    }
    
    let lineText = stationLine ? ' (' + stationLine + ')' : '';
    let debugText = window.debugMode ? ' [' + stationId + ']' : '';
    stationNameElement.innerHTML = station.name + lineText + debugText;
}

let computeStationPositions = (originStationId, travelTimes) => {
    let originLat = stations[originStationId || defaultStop].lat;
    let originLon = stations[originStationId || defaultStop].lon;

    let positions = {};
    for (let stationId of Object.keys(stations)) {
        let {lat, lon} = stations[stationId];

        let deltaY = lat - originLat;
        let deltaX = (lon - originLon) * 0.767;
        let angle = Math.atan2(deltaY, deltaX) + 30 / 180 * Math.PI;
        let origDist = Math.sqrt(Math.pow(deltaX, 2) + Math.pow(deltaY, 2));

        let dist;
        if (window.useTravelTimeDistance || !travelTimes) {
            dist = origDist * 9;
        } else {
            dist = (travelTimes[stationId]) / maxTravelTime;
        }
        positions[stationId] = {x: Math.cos(angle) * dist, y: Math.sin(angle) * dist};
    }

    return positions;
}

let tooltip = document.createElement('div');
tooltip.setAttribute('class', 'tooltip');
tooltip.style.display = 'none';
document.body.appendChild(tooltip);

let shouldHideTooltip = true;
let addClickHandlers = (selection) => {
    selection.on('click', (event, d) => {
        if (event.ctrlKey || event.metaKey) {
            window.homeStationId = d;
            addStationToList();
        } else {
            setHomeStationId(d);
        }
      }).on('mouseenter', (event, d) => {
        shouldHideTooltip = false;
      tooltip.style.top = (event.pageY + 10) + 'px';
        tooltip.style.left = (event.pageX + 10) + 'px';
        tooltip.style.display = 'block';
        
        let stationLine = null;
        for (let lineId of Object.keys(lines)) {
            if (lines[lineId].stations.includes(d)) {
                stationLine = lineId;
                break;
            }
        }
        
        let innerHTML = "<strong>" + stations[d].name + "</strong>";
        if (stationLine) {
            innerHTML += " <strong>(" + stationLine + ")</strong>";
        }
        innerHTML += "<br/>";
        
        if (travelTimes) {
            let minutesAway = (travelTimes[d] / 60 | 0);
            innerHTML += minutesAway + ' minutes away';
        }
        tooltip.innerHTML = innerHTML;
  }).on('mouseleave', (d) => {
        shouldHideTooltip = true;
        setTimeout(() => {
            if (shouldHideTooltip) tooltip.style.display = 'none';
        }, 100);
  })
}

let setStationPositions = (stationPositions) => {
  let xValue = (stationId) => stationPositions[stationId].x;
  let yValue = (stationId) => stationPositions[stationId].y;
  let allStationIds = Object.keys(stations);
  let xScale = d3.scaleLinear().range([0, width]).domain([ -1, 1 ]);
  let yScale = d3.scaleLinear().range([height, 0]).domain([ -1, 1 ]);
  let xMap = (x) => xScale(xValue(x));
  let yMap = (y) => yScale(yValue(y));
    let stationPositionIsReasonable = (stationId) => {
        let x = xValue(stationId);
        let y = yValue(stationId);
        return x > -5 && x < 5 && y > -5 && y < 5;
    }

  let lineFunc = d3.line().x(xMap).y(yMap).curve(d3.curveNatural);
    let createLine = (subwayLine) => {
        return lineFunc(subwayLine.stations.filter(stationPositionIsReasonable));
    }
    
    let lineSelection = container.selectAll('.line').data(Object.values(lines));
  lineSelection.enter().append('path').attr('class', 'line').attr('stroke', (l) => l.color).attr('stroke-width', 3).merge(lineSelection).transition().attr('d', createLine).attr('fill', 'none');

    let stopSelection = container.selectAll('.stop').data(Object.keys(stations));
  let merged = stopSelection.enter().append('circle').attr('class', 'stop').attr('r', '2').attr('fill', 'black').merge(stopSelection);
    merged.transition().attr('cx', xMap).attr('cy', yMap);
    addClickHandlers(merged);
    updateStationColors();
    
    let homeSelection = container.selectAll('.home').data([1]);
    merged = homeSelection.enter().append('circle').attr('class', 'home').attr('r', '3').attr('fill', 'white').attr('stroke', 'black').attr('stroke-width', 2).merge(homeSelection);
    merged.transition().attr('cx', () => xScale(0)).attr('cy', () => yScale(0));
    addClickHandlers(merged);
}

let updateMap = (homeStationId, schedule) => {
    if (homeStationId) {
        hourCircleBlank.transition().attr('opacity', 0);
        hourCircle.transition().attr('opacity', 1);
        let initialElement = document.getElementById('initial');
        let explanationElement = document.getElementById('explanation');
        if (initialElement) initialElement.style.display = 'none';
        if (explanationElement) explanationElement.style.display = 'block';
    }
    
    if (homeStationId && schedule) {
        computeTravelTimes(homeStationId, schedule, (times) => {
            window.travelTimes = times;
            setStationPositions(computeStationPositions(homeStationId, times));
            updateSavedStationsList();
        })
    } else {
        setStationPositions(computeStationPositions(null, null));
        updateSavedStationsList();
    }
}

window.homeStationId = defaultStop;
window.schedule = 'weekday_8am';

//let defaultStationIds = ['626', 'D15', '631', '127', 'A28', 'A31', 'R20', '636', 'D20', '637', 'L08', 'A41', 'R31'];
let defaultStationIds = ['631', '127', 'A28', 'R20', 'R31'];
let defaultSavedStations = [];
defaultStationIds.forEach(stationId => {
    if (stations[stationId]) {
        let stationLine = null;
        for (let lineId of Object.keys(lines)) {
            if (lines[lineId].stations.includes(stationId)) {
                stationLine = lineId;
                break;
            }
        }
        defaultSavedStations.push({
            id: stationId,
            name: stations[stationId].name,
            line: stationLine
        });
    }
});

window.savedStations = [...defaultSavedStations];
window.useTravelTimeDistance = true;
window.debugMode = false;

window.addStationToList = () => {
    if (!window.homeStationId) {
        return;
    }
    
    if (window.savedStations.find(saved => saved.id === window.homeStationId)) {
        return;
    }
    
    let station = stations[window.homeStationId];
    let stationLine = null;
    for (let lineId of Object.keys(lines)) {
        if (lines[lineId].stations.includes(window.homeStationId)) {
            stationLine = lineId;
            break;
        }
    }
    
    window.savedStations.push({
        id: window.homeStationId,
        name: station.name,
        line: stationLine
    });
    
    updateSavedStationsList();
    updateStationColors();
}

window.removeStationFromList = (stationId) => {
    window.savedStations = window.savedStations.filter(saved => saved.id !== stationId);
    updateSavedStationsList();
    updateStationColors();
}

window.clearStationList = () => {
    if (window.savedStations.length === 0) {
        return;
    }
    
    if (confirm('Are you sure you want to clear all saved stations?')) {
        window.savedStations = [];
        updateSavedStationsList();
        updateStationColors();
    }
}

let updateStationColors = () => {
    container.selectAll('.stop').attr('fill', (d) => {
        let isSaved = window.savedStations.find(saved => saved.id === d);
        return isSaved ? 'gray' : 'black';
    });
}

let updateSavedStationsList = () => {
    let listContainer = document.getElementById('savedStationsList');
    
    if (!listContainer) {
        return;
    }
    
    if (window.savedStations.length === 0) {
        listContainer.innerHTML = '<div style="opacity: 0.5; font-size: 12px;">No stations saved</div>';
        let clearBtn = document.getElementById('clearListBtn');
        if (clearBtn) clearBtn.style.display = 'none';
        return;
    }
    
    let clearBtn = document.getElementById('clearListBtn');
    if (clearBtn) clearBtn.style.display = 'block';
    
    let html = '';
    window.savedStations.forEach(saved => {
        let lineText = saved.line ? ' (' + saved.line + ')' : '';
        let debugText = window.debugMode ? ' [' + saved.id + ']' : '';
        let travelTimeText = '';
        
        if (window.homeStationId && window.travelTimes && window.travelTimes[saved.id]) {
            let minutes = Math.round(window.travelTimes[saved.id] / 60);
            travelTimeText = `<span style="color: #9fa8da; font-weight: bold; font-size: 14px; margin-right: 8px;">${minutes}m</span>`;
        }
        
        html += `
            <div class="saved-station-item">
                <span style="flex-grow: 1;">${travelTimeText}${saved.name}${lineText}${debugText}</span>
                <button class="remove-station-btn" onclick="removeStationFromList('${saved.id}')">×</button>
            </div>
        `;
    });
    
    listContainer.innerHTML = html;
}

let setSchedule = (schedule) => {
    window.schedule = schedule;
    updateMap(window.homeStationId, window.schedule);
}
let setHomeStationId = (homeStationId) => {
    window.homeStationId = homeStationId;
    updateSelectedStationDisplay(homeStationId);
    updateMap(window.homeStationId, window.schedule);
}

window.toggleDistanceMode = () => {
    window.useTravelTimeDistance = !window.useTravelTimeDistance;
    if (window.homeStationId) {
        updateMap(window.homeStationId, window.schedule);
    } else {
        setStationPositions(computeStationPositions(null, null));
    }
}

window.toggleDebugMode = () => {
    window.debugMode = !window.debugMode;
    updateSelectedStationDisplay(window.homeStationId);
    updateSavedStationsList();
}

document.addEventListener('DOMContentLoaded', () => {
    updateMap(defaultStop, window.schedule);
    document.getElementById('toggleDistanceChk').checked = false;
    document.getElementById('debugChk').checked = false;
    window.debugMode = false;
    updateSelectedStationDisplay(defaultStop);
    updateSavedStationsList();
    document.getElementById('initial').style.display = 'none';
    document.getElementById('explanation').style.display = 'block';
});
getSchedule(window.schedule, (data) => {});
