/* ============================================================
   TellStory UI — Condition Builder Widget
   Reusable UI for building variable conditions.
   ============================================================ */

(function () {
  'use strict';

  // Variables are populated dynamically from the loaded story's parsedData.
  // This empty fallback is used only if no story is loaded yet.
  var KNOWN_VARIABLES = [];

  var NUMBER_OPS = [
    { value: '==', label: '==' },
    { value: '!=', label: '!=' },
    { value: '>', label: '>' },
    { value: '<', label: '<' },
    { value: '>=', label: '>=' },
    { value: '<=', label: '<=' }
  ];

  var BOOL_OPS = [
    { value: 'is_true', label: 'is true' },
    { value: 'is_false', label: 'is false' }
  ];

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /**
   * Resolve the list of variables to use.
   * Merges options.variables (from parsedData) with known defaults.
   */
  function resolveVariables(optVars) {
    if (optVars && optVars.length > 0) return optVars;

    // Try to pull from parsedData on the global state if available
    if (window.editorState && window.editorState.parsedData && window.editorState.parsedData.variables) {
      var parsed = window.editorState.parsedData.variables;
      var list = [];
      for (var name in parsed) {
        if (parsed.hasOwnProperty(name)) {
          list.push({ name: name, type: parsed[name].type || inferType(parsed[name].initial) });
        }
      }
      if (list.length > 0) return list;
    }

    return KNOWN_VARIABLES;
  }

  function inferType(val) {
    if (val === 'true' || val === 'false' || val === true || val === false) return 'bool';
    if (!isNaN(Number(val)) && val !== '') return 'number';
    return 'string';
  }

  function getVarType(varName, variables) {
    for (var i = 0; i < variables.length; i++) {
      if (variables[i].name === varName) return variables[i].type;
    }
    // Heuristic: names starting with has_, is_, did_, etc. are likely boolean
    if (/^(has_|is_|did_|was_|not_|published_|sold_|maya_|planted_|wrote_|casey_)/.test(varName)) return 'bool';
    return 'number';
  }

  /**
   * Group variables into categories for the dropdown.
   */
  function groupVariables(variables) {
    var numbers = [];
    var booleans = [];
    for (var i = 0; i < variables.length; i++) {
      var v = variables[i];
      if (v.type === 'bool' || v.type === 'boolean') {
        booleans.push(v);
      } else {
        numbers.push(v);
      }
    }
    numbers.sort(function (a, b) { return a.name.localeCompare(b.name); });
    booleans.sort(function (a, b) { return a.name.localeCompare(b.name); });
    return { numbers: numbers, booleans: booleans };
  }

  /**
   * Build the variable <select> HTML with optgroups.
   */
  function buildVarSelectHTML(variables, selectedName) {
    var groups = groupVariables(variables);
    var html = '<option value="">Variable...</option>';

    if (groups.numbers.length) {
      html += '<optgroup label="Numbers">';
      for (var i = 0; i < groups.numbers.length; i++) {
        var n = groups.numbers[i].name;
        var sel = (n === selectedName) ? ' selected' : '';
        html += '<option value="' + escapeHtml(n) + '"' + sel + '>' + escapeHtml(n) + '</option>';
      }
      html += '</optgroup>';
    }
    if (groups.booleans.length) {
      html += '<optgroup label="Booleans">';
      for (var i = 0; i < groups.booleans.length; i++) {
        var n = groups.booleans[i].name;
        var sel = (n === selectedName) ? ' selected' : '';
        html += '<option value="' + escapeHtml(n) + '"' + sel + '>' + escapeHtml(n) + '</option>';
      }
      html += '</optgroup>';
    }

    html += '<optgroup label="Custom"><option value="__custom__">Custom variable...</option></optgroup>';
    return html;
  }

  /**
   * Build operator <select> HTML based on variable type.
   */
  function buildOpSelectHTML(varType, selectedOp) {
    var ops = (varType === 'bool' || varType === 'boolean') ? BOOL_OPS : NUMBER_OPS;
    var html = '';
    for (var i = 0; i < ops.length; i++) {
      var sel = (ops[i].value === selectedOp) ? ' selected' : '';
      html += '<option value="' + ops[i].value + '"' + sel + '>' + escapeHtml(ops[i].label) + '</option>';
    }
    return html;
  }

  // ============================================================
  // Main create function
  // ============================================================

  function create(containerEl, options) {
    options = options || {};
    var variables = resolveVariables(options.variables);
    var conditions = [];
    var mode = options.mode || 'ink';
    var onChange = options.onChange || function () {};

    // Build DOM structure
    var wrapper = document.createElement('div');
    wrapper.className = 'condition-builder';

    var rowsContainer = document.createElement('div');
    rowsContainer.className = 'condition-rows';

    var emptyMsg = document.createElement('div');
    emptyMsg.className = 'condition-empty';
    emptyMsg.textContent = 'No conditions';

    var addBtn = document.createElement('button');
    addBtn.className = 'btn btn-link condition-add-btn';
    addBtn.textContent = '+ Add condition';
    addBtn.type = 'button';

    wrapper.appendChild(rowsContainer);
    wrapper.appendChild(addBtn);
    containerEl.appendChild(wrapper);

    // --- Internal functions ---

    function updateEmptyState() {
      if (conditions.length === 0) {
        if (!rowsContainer.contains(emptyMsg)) {
          rowsContainer.appendChild(emptyMsg);
        }
      } else {
        if (rowsContainer.contains(emptyMsg)) {
          rowsContainer.removeChild(emptyMsg);
        }
      }
    }

    function fireChange() {
      onChange(getConditions(), getInkString());
    }

    function addConditionRow(cond) {
      cond = cond || { variable: '', op: '', value: '' };
      var idx = conditions.length;
      conditions.push(cond);

      var varType = cond.variable ? getVarType(cond.variable, variables) : 'number';
      // Determine default op
      if (!cond.op) {
        if (varType === 'bool' || varType === 'boolean') {
          cond.op = (cond.value === false) ? 'is_false' : 'is_true';
        } else {
          cond.op = '>=';
        }
      }

      var row = document.createElement('div');
      row.className = 'condition-row';
      row.dataset.idx = idx;

      // Variable select
      var varSelect = document.createElement('select');
      varSelect.className = 'condition-var-select';
      varSelect.innerHTML = buildVarSelectHTML(variables, cond.variable);

      // If the condition has a custom variable not in the list, add it
      if (cond.variable && varSelect.value !== cond.variable) {
        var customOpt = document.createElement('option');
        customOpt.value = cond.variable;
        customOpt.textContent = cond.variable;
        customOpt.selected = true;
        varSelect.insertBefore(customOpt, varSelect.firstChild.nextSibling);
      }

      // Operator select
      var opSelect = document.createElement('select');
      opSelect.className = 'condition-op-select';
      opSelect.innerHTML = buildOpSelectHTML(varType, cond.op);

      // Value input
      var valueInput = document.createElement('input');
      valueInput.type = 'number';
      valueInput.className = 'condition-value-input';
      valueInput.placeholder = 'Value';
      if (cond.value !== '' && cond.value !== null && cond.value !== undefined && typeof cond.value === 'number') {
        valueInput.value = cond.value;
      } else if (typeof cond.value === 'string' && cond.value !== '') {
        valueInput.value = cond.value;
      }

      // Hide value for booleans
      var isBool = (varType === 'bool' || varType === 'boolean');
      if (isBool) valueInput.style.display = 'none';

      // Remove button
      var removeBtn = document.createElement('button');
      removeBtn.className = 'btn condition-remove-btn';
      removeBtn.type = 'button';
      removeBtn.textContent = '\u00d7';
      removeBtn.title = 'Remove condition';

      row.appendChild(varSelect);
      row.appendChild(opSelect);
      row.appendChild(valueInput);
      row.appendChild(removeBtn);

      rowsContainer.appendChild(row);
      updateEmptyState();

      // --- Event listeners ---

      varSelect.addEventListener('change', function () {
        if (varSelect.value === '__custom__') {
          var customName = prompt('Enter variable name:');
          if (customName && customName.match(/^\w+$/)) {
            var customOpt = document.createElement('option');
            customOpt.value = customName;
            customOpt.textContent = customName;
            customOpt.selected = true;
            varSelect.insertBefore(customOpt, varSelect.querySelector('optgroup:last-of-type'));
            cond.variable = customName;
          } else {
            varSelect.value = cond.variable || '';
            return;
          }
        } else {
          cond.variable = varSelect.value;
        }

        var newType = getVarType(cond.variable, variables);
        var wasBool = (opSelect.innerHTML.indexOf('is_true') !== -1);
        var nowBool = (newType === 'bool' || newType === 'boolean');

        if (wasBool !== nowBool) {
          opSelect.innerHTML = buildOpSelectHTML(newType, '');
          cond.op = opSelect.value;
        }

        if (nowBool) {
          valueInput.style.display = 'none';
          cond.value = (cond.op === 'is_false') ? false : true;
        } else {
          valueInput.style.display = '';
          cond.value = valueInput.value !== '' ? Number(valueInput.value) : '';
        }

        fireChange();
      });

      opSelect.addEventListener('change', function () {
        cond.op = opSelect.value;
        var curType = getVarType(cond.variable, variables);
        if (curType === 'bool' || curType === 'boolean') {
          cond.value = (cond.op === 'is_false') ? false : true;
        }
        fireChange();
      });

      valueInput.addEventListener('input', function () {
        cond.value = valueInput.value !== '' ? Number(valueInput.value) : '';
        fireChange();
      });

      removeBtn.addEventListener('click', function () {
        var i = conditions.indexOf(cond);
        if (i !== -1) conditions.splice(i, 1);
        row.remove();
        updateEmptyState();
        fireChange();
      });

      return row;
    }

    // --- Add button ---
    addBtn.addEventListener('click', function () {
      addConditionRow();
      fireChange();
    });

    // --- Public API ---

    function getConditions() {
      var result = [];
      for (var i = 0; i < conditions.length; i++) {
        var c = conditions[i];
        if (!c.variable) continue;
        var varType = getVarType(c.variable, variables);
        var isBool = (varType === 'bool' || varType === 'boolean');

        if (isBool) {
          result.push({
            variable: c.variable,
            op: '==',
            value: (c.op === 'is_false') ? false : true
          });
        } else {
          if (c.value === '' || c.value === null || c.value === undefined) continue;
          result.push({
            variable: c.variable,
            op: c.op || '>=',
            value: Number(c.value)
          });
        }
      }
      return result;
    }

    function getInkString() {
      var parts = [];
      var conds = getConditions();
      for (var i = 0; i < conds.length; i++) {
        var c = conds[i];
        if (c.value === true) {
          parts.push(c.variable);
        } else if (c.value === false) {
          parts.push('not ' + c.variable);
        } else {
          parts.push(c.variable + ' ' + c.op + ' ' + c.value);
        }
      }
      return parts.join(' && ');
    }

    function setConditions(arr) {
      // Clear existing rows
      conditions.length = 0;
      while (rowsContainer.firstChild) {
        rowsContainer.removeChild(rowsContainer.firstChild);
      }

      if (!arr || arr.length === 0) {
        updateEmptyState();
        fireChange();
        return;
      }

      for (var i = 0; i < arr.length; i++) {
        var c = arr[i];
        var varType = getVarType(c.variable, variables);
        var isBool = (varType === 'bool' || varType === 'boolean');

        var rowCond = {
          variable: c.variable,
          op: c.op,
          value: c.value
        };

        // Normalize boolean representation for internal use
        if (isBool || c.value === true || c.value === false) {
          rowCond.op = (c.value === false) ? 'is_false' : 'is_true';
        }

        addConditionRow(rowCond);
      }

      updateEmptyState();
      fireChange();
    }

    function destroy() {
      if (wrapper.parentNode) {
        wrapper.parentNode.removeChild(wrapper);
      }
      conditions.length = 0;
    }

    // --- Initialize ---
    if (options.initialConditions && options.initialConditions.length > 0) {
      setConditions(options.initialConditions);
    } else {
      updateEmptyState();
    }

    return {
      getConditions: getConditions,
      getInkString: getInkString,
      setConditions: setConditions,
      destroy: destroy
    };
  }

  // Expose globally
  window.conditionBuilder = {
    create: create
  };

})();
