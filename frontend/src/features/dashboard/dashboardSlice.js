import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import apiClient from '../../services/apiClient';
import { extractErrorMessage } from '../../utils/formatters';

export const fetchEmployeeDashboard = createAsyncThunk(
  'dashboard/fetchEmployeeDashboard',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get('/dashboard/employee');
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to load employee dashboard.'));
    }
  }
);

export const fetchManagerDashboard = createAsyncThunk(
  'dashboard/fetchManagerDashboard',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get('/dashboard/manager');
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to load manager dashboard.'));
    }
  }
);

export const fetchHRDashboard = createAsyncThunk(
  'dashboard/fetchHRDashboard',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get('/dashboard/hr');
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to load HR dashboard.'));
    }
  }
);

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState: {
    employeeData: null,
    managerData: null,
    hrData: null,
    loading: false,
    error: null,
  },
  reducers: {
    clearDashboardError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEmployeeDashboard.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchEmployeeDashboard.fulfilled, (state, action) => {
        state.loading = false;
        state.employeeData = action.payload;
      })
      .addCase(fetchEmployeeDashboard.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchManagerDashboard.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchManagerDashboard.fulfilled, (state, action) => {
        state.loading = false;
        state.managerData = action.payload;
      })
      .addCase(fetchManagerDashboard.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchHRDashboard.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchHRDashboard.fulfilled, (state, action) => {
        state.loading = false;
        state.hrData = action.payload;
      })
      .addCase(fetchHRDashboard.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearDashboardError } = dashboardSlice.actions;

export const selectEmployeeDashboard = (state) => state.dashboard.employeeData;
export const selectManagerDashboard = (state) => state.dashboard.managerData;
export const selectHRDashboard = (state) => state.dashboard.hrData;
export const selectDashboardLoading = (state) => state.dashboard.loading;
export const selectDashboardError = (state) => state.dashboard.error;

export default dashboardSlice.reducer;
