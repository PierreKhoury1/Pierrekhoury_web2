var margin = { top: 20, right: 140, bottom: 20, left: 140 };
var width = 960 - margin.right - margin.left;
var height = 640 - margin.top - margin.bottom;
var i = 0;
var duration = 650;
var root;
var selectedNode = null;

var detailsTitle = document.getElementById("detailsTitle");
var detailsPath = document.getElementById("detailsPath");
var detailsBody = document.getElementById("detailsBody");
var detailsMeta = document.getElementById("detailsMeta");

var tree = d3.layout.tree();
var diagonal = d3.svg.diagonal().projection(function (d) {
  return [d.y, d.x];
});

var container = d3.select("#tree");
var svg = container.append("svg");
var vis = svg.append("g");

function setSize() {
  var containerWidth = container.node().clientWidth || 960;
  var containerHeight = container.node().clientHeight || 600;
  var minWidth = 720;
  var minHeight = 420;

  width = Math.max(minWidth, containerWidth - margin.left - margin.right);
  height = Math.max(minHeight, containerHeight - margin.top - margin.bottom);

  tree.size([height, width]);
  svg
    .attr("width", width + margin.right + margin.left)
    .attr("height", height + margin.top + margin.bottom);
  vis.attr("transform", "translate(" + margin.left + "," + margin.top + ")");
}

function initTree(json) {
  root = json;
  setSize();
  root.x0 = height / 2;
  root.y0 = 0;

  if (root.children) {
    root.children.forEach(collapse);
  }

  selectedNode = root;
  renderDetails(root);
  update(root);
}

if (window.ARF_DATA) {
  initTree(window.ARF_DATA);
} else {
  d3.json("arf.json", function (error, json) {
    if (error) {
      console.error(error);
      return;
    }
    initTree(json);
  });
}

function collapse(d) {
  if (d.children) {
    d._children = d.children;
    d._children.forEach(collapse);
    d.children = null;
  }
}

function isActionNode(d) {
  return d && (d.type === "action" || d.type === "detail");
}

function expand(d) {
  if (d._children) {
    d.children = d._children;
    d._children = null;
  }
  if (d.children) {
    d.children.forEach(expand);
  }
}

function expandAll() {
  if (!root) {
    return;
  }
  expand(root);
  update(root);
}

function collapseAll() {
  if (!root) {
    return;
  }
  if (root.children) {
    root.children.forEach(collapse);
  }
  selectedNode = root;
  renderDetails(root);
  update(root);
}

function buildPath(d) {
  var parts = [];
  var current = d;

  while (current) {
    parts.unshift(current.name);
    current = current.parent;
  }

  return parts.join(" / ");
}

function renderDetails(d) {
  if (!detailsTitle || !detailsBody) {
    return;
  }

  detailsTitle.textContent = d.name || "Node";
  detailsPath.textContent = buildPath(d);
  detailsMeta.textContent = d.type ? "Type: " + d.type : "";

  while (detailsBody.firstChild) {
    detailsBody.removeChild(detailsBody.firstChild);
  }

  if (d.description) {
    var description = document.createElement("p");
    description.textContent = d.description;
    detailsBody.appendChild(description);
  }

  var childCount = 0;
  if (d.children) {
    childCount += d.children.length;
  }
  if (d._children) {
    childCount += d._children.length;
  }
  if (childCount) {
    var countRow = document.createElement("div");
    countRow.className = "details-row";
    var countLabel = document.createElement("span");
    countLabel.textContent = "Contains";
    var countValue = document.createElement("div");
    countValue.textContent = childCount + " items";
    countRow.appendChild(countLabel);
    countRow.appendChild(countValue);
    detailsBody.appendChild(countRow);
  }

  if (d.url) {
    var linkRow = document.createElement("div");
    linkRow.className = "details-row";
    var linkLabel = document.createElement("span");
    linkLabel.textContent = "Link";
    var linkValue = document.createElement("div");
    var link = document.createElement("a");
    link.href = d.url;
    link.textContent = d.url;
    if (d.url.indexOf("http") === 0) {
      link.target = "_blank";
      link.rel = "noopener";
    }
    linkValue.appendChild(link);
    linkRow.appendChild(linkLabel);
    linkRow.appendChild(linkValue);
    detailsBody.appendChild(linkRow);
  }

  if (!d.description && !d.url && !childCount) {
    var placeholder = document.createElement("p");
    placeholder.textContent = "No notes yet. Add a description in arf.json.";
    detailsBody.appendChild(placeholder);
  }
}

function update(source) {
  var nodes = tree.nodes(root).reverse();
  var nodeCount = nodes.length;
  var containerHeight = container.node().clientHeight || 600;
  var minHeight = Math.max(420, nodeCount * 22, containerHeight - margin.top - margin.bottom);

  if (minHeight !== height) {
    height = minHeight;
    tree.size([height, width]);
    nodes = tree.nodes(root).reverse();
  }

  var maxDepth = d3.max(nodes, function (d) {
    return d.depth;
  }) || 1;
  var depthSpacing = Math.max(140, Math.min(220, width / (maxDepth + 1)));

  nodes.forEach(function (d) {
    d.y = d.depth * depthSpacing;
  });

  svg.attr("height", height + margin.top + margin.bottom);

  var node = vis.selectAll("g.node").data(nodes, function (d) {
    return d.id || (d.id = ++i);
  });

  var nodeEnter = node
    .enter()
    .append("g")
    .attr("class", "node")
    .attr("transform", "translate(" + source.y0 + "," + source.x0 + ")")
    .on("click", function (d) {
      if (isActionNode(d) && d.url) {
        window.open(d.url, "_blank", "noopener");
        selectedNode = d;
        renderDetails(d);
        update(d);
        return;
      }
      if (d.children || d._children) {
        toggle(d);
      }
      selectedNode = d;
      renderDetails(d);
      update(d);
    });

  nodeEnter.append("circle").attr("r", 1e-6);

  nodeEnter
    .append("text")
    .attr("x", function (d) {
      return d.children || d._children ? -12 : 12;
    })
    .attr("dy", ".35em")
    .attr("text-anchor", function (d) {
      return d.children || d._children ? "end" : "start";
    })
    .text(function (d) {
      return d.name;
    })
    .style("fill-opacity", 1e-6);

  nodeEnter.append("title").text(function (d) {
    return d.description || d.name;
  });

  nodeEnter
    .filter(isActionNode)
    .each(function (d) {
      var text = d3.select(this).select("text");
      var textNode = text.node();
      if (!textNode) {
        return;
      }
      var bbox = textNode.getBBox();
      var width = bbox.width || (d.name ? d.name.length * 7 : 60);
      var height = bbox.height || 16;
      d3.select(this)
        .insert("rect", "text")
        .attr("class", "node-action-box")
        .attr("x", bbox.x - 8)
        .attr("y", bbox.y - 6)
        .attr("width", width + 16)
        .attr("height", height + 12)
        .attr("rx", 10)
        .attr("ry", 10);
    });

  nodeEnter
    .classed("node--link", function (d) {
      return d.type === "url";
    })
    .classed("node--action", function (d) {
      return isActionNode(d);
    })
    .classed("node--collapsed", function (d) {
      return !!d._children;
    })
    .classed("node--leaf", function (d) {
      return !d.children && !d._children;
    })
    .classed("node--selected", function (d) {
      return selectedNode && d === selectedNode;
    });

  var nodeUpdate = node
    .transition()
    .duration(duration)
    .attr("transform", function (d) {
      return "translate(" + d.y + "," + d.x + ")";
    });

  nodeUpdate.select("circle").attr("r", function (d) {
    return isActionNode(d) ? 0 : 9;
  });

  nodeUpdate.select("text").style("fill-opacity", 1);

  var nodeExit = node
    .exit()
    .transition()
    .duration(duration)
    .attr("transform", function (d) {
      return "translate(" + source.y + "," + source.x + ")";
    })
    .remove();

  nodeExit.select("circle").attr("r", 1e-6);
  nodeExit.select("text").style("fill-opacity", 1e-6);

  var link = vis.selectAll("path.link").data(tree.links(nodes), function (d) {
    return d.target.id;
  });

  link
    .enter()
    .insert("path", "g")
    .attr("class", "link")
    .attr("d", function () {
      var o = { x: source.x0, y: source.y0 };
      return diagonal({ source: o, target: o });
    })
    .transition()
    .duration(duration)
    .attr("d", diagonal);

  link
    .transition()
    .duration(duration)
    .attr("d", diagonal);

  link
    .exit()
    .transition()
    .duration(duration)
    .attr("d", function () {
      var o = { x: source.x, y: source.y };
      return diagonal({ source: o, target: o });
    })
    .remove();

  node
    .classed("node--link", function (d) {
      return d.type === "url";
    })
    .classed("node--action", function (d) {
      return isActionNode(d);
    })
    .classed("node--collapsed", function (d) {
      return !!d._children;
    })
    .classed("node--leaf", function (d) {
      return !d.children && !d._children;
    })
    .classed("node--selected", function (d) {
      return selectedNode && d === selectedNode;
    });

  nodes.forEach(function (d) {
    d.x0 = d.x;
    d.y0 = d.y;
  });
}

function toggle(d) {
  if (d.children) {
    d._children = d.children;
    d.children = null;
    return;
  }

  if (d._children) {
    d.children = d._children;
    d._children = null;
  }
}

var resizeTimer;
window.addEventListener("resize", function () {
  if (!root) {
    return;
  }
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function () {
    setSize();
    update(root);
  }, 150);
});

function setupDetailsControls() {
  var controls = document.querySelector(".details-controls");
  if (!controls) {
    return;
  }
  controls.addEventListener("click", function (event) {
    var button = event.target.closest("button[data-action]");
    if (!button) {
      return;
    }
    var action = button.getAttribute("data-action");
    if (action === "expand") {
      expandAll();
      return;
    }
    if (action === "collapse") {
      collapseAll();
    }
  });
}

function setupProfilePhotoFallback() {
  var photo = document.querySelector(".profile-photo img");
  if (!photo) {
    return;
  }
  photo.addEventListener("error", function () {
    if (!photo.dataset.retry) {
      photo.dataset.retry = "1";
      photo.src = photo.dataset.fallback;
      return;
    }
    if (!photo.dataset.retrySecondary) {
      photo.dataset.retrySecondary = "1";
      photo.src = photo.dataset.fallbackSecondary;
      photo.classList.add("profile-screenshot");
      return;
    }
    photo.style.display = "none";
    if (photo.parentElement) {
      photo.parentElement.classList.add("photo-fallback");
    }
  });
}

function setupScrollReveal() {
  var targets = document.querySelectorAll(
    ".hero-card, .details-panel, .status-item, .info-card, .matrix-card, .timeline-item, .contact-card, .preview-card, .blog-item"
  );
  if (!targets.length) {
    return;
  }

  Array.prototype.forEach.call(targets, function (el) {
    el.classList.add("reveal-on-scroll");
  });

  if (!("IntersectionObserver" in window)) {
    Array.prototype.forEach.call(targets, function (el) {
      el.classList.add("is-visible");
    });
    return;
  }

  var observer = new IntersectionObserver(
    function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.2, rootMargin: "0px 0px -10% 0px" }
  );

  Array.prototype.forEach.call(targets, function (el) {
    observer.observe(el);
  });
}

function forceScrollTop() {
  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }
  window.addEventListener("load", function () {
    window.scrollTo(0, 0);
  });
}

setupScrollReveal();
forceScrollTop();
setupDetailsControls();
setupProfilePhotoFallback();
