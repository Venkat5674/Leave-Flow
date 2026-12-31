import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import apiClient from '../../services/apiClient';
import { extractErrorMessage } from '../../utils/formatters';

export const fetchEmployees = createAsyncThunk(
  'employees/fetchEmployees',
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get('/employees', { params });
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to load employees.'));
    }
  }
);

export const fetchEmployeeById = createAsyncThunk(
  'employees/fetchEmployeeById',
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`/employees/${id}`);
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to load employee details.'));
    }
  }
);

export const createEmployee = createAsyncThunk(
  'employees/createEmployee',
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post('/employees', payload);
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to create employee.'));
    }
  }
);

export const updateEmployee = createAsyncThunk(
  'employees/updateEmployee',
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`/employees/${id}`, payload);
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to update employee.'));
    }
  }
);

const employeeSlice = createSlice({
  name: 'employees',
  initialState: {
    list: { items: [], total: 0, page: 1, limit: 20, pages: 1 },
    selectedEmployee: null,
    loading: false,
    actionLoading: false,
    error: null,
  },
  reducers: {
    clearEmployeeError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEmployees.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchEmployees.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload;
      })
      .addCase(fetchEmployees.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchEmployeeById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchEmployeeById.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedEmployee = action.payload;
      })
      .addCase(fetchEmployeeById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(createEmployee.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(createEmployee.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.list.items = [action.payload, ...state.list.items];
        state.list.total += 1;
      })
      .addCase(createEmployee.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })
      .addCase(updateEmployee.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(updateEmployee.fulfilled, (state, action) => {
        state.actionLoading = false;
        const idx = state.list.items.findIndex((e) => e.id === action.payload.id);
        if (idx !== -1) state.list.items[idx] = action.payload;
        if (state.selectedEmployee?.id === action.payload.id) {
          state.selectedEmployee = action.payload;
        }
      })
      .addCase(updateEmployee.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      });
  },
});

export const { clearEmployeeError } = employeeSlice.actions;

export const selectEmployeesList = (state) => state.employees.list;
export const selectSelectedEmployee = (state) => state.employees.selectedEmployee;
export const selectEmployeesLoading = (state) => state.employees.loading;
export const selectEmployeeActionLoading = (state) => state.employees.actionLoading;
export const selectEmployeesError = (state) => state.employees.error;

export default employeeSlice.reducer;
